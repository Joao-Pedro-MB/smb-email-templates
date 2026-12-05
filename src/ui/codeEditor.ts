import { html } from '@codemirror/lang-html';
import { Compartment, EditorState } from '@codemirror/state';
import { oneDark } from '@codemirror/theme-one-dark';
import { EditorView } from '@codemirror/view';
import { basicSetup } from 'codemirror';

export interface HtmlCodeEditorHandle {
  setValue: (nextValue: string) => void;
  getValue: () => string;
  setReadOnly: (readOnly: boolean) => void;
  setDarkTheme: (isDark: boolean) => void;
  destroy: () => void;
}

const lightEditorTheme = EditorView.theme(
  {
    '&': {
      backgroundColor: '#FFFFFF',
      color: '#0F172A',
      border: '1px solid #CBD5E1',
    },
    '.cm-gutters': {
      backgroundColor: '#F8FAFC',
      color: '#64748B',
      borderRight: '1px solid #E2E8F0',
    },
    '.cm-activeLine': {
      backgroundColor: '#F1F5F9',
    },
    '.cm-activeLineGutter': {
      backgroundColor: '#E2E8F0',
    },
  },
  { dark: false }
);

/**
 * Modern CodeMirror 6 HTML editor adapter with dynamic Light/Dark Studio theme syncing.
 */
export function createHtmlCodeEditor(
  parent: HTMLElement,
  initialValue: string,
  onUserChange: (value: string) => void,
  initialDark = false
): HtmlCodeEditorHandle {
  const readOnlyCompartment = new Compartment();
  const themeCompartment = new Compartment();
  let isSyncingProgrammatically = false;

  const updateListener = EditorView.updateListener.of((update) => {
    if (update.docChanged && !isSyncingProgrammatically) {
      onUserChange(update.state.doc.toString());
    }
  });

  const baseLayoutTheme = EditorView.theme({
    '&': {
      height: '380px',
      fontSize: '12.5px',
      borderRadius: '10px',
      overflow: 'hidden',
    },
    '.cm-scroller': {
      fontFamily: "ui-monospace, 'Cascadia Code', 'JetBrains Mono', Menlo, monospace",
    },
  });

  const view = new EditorView({
    parent,
    state: EditorState.create({
      doc: initialValue,
      extensions: [
        basicSetup,
        html(),
        baseLayoutTheme,
        themeCompartment.of(initialDark ? oneDark : lightEditorTheme),
        readOnlyCompartment.of(EditorState.readOnly.of(false)),
        updateListener,
      ],
    }),
  });

  return {
    setValue(nextValue: string) {
      const current = view.state.doc.toString();
      if (current === nextValue) return;
      isSyncingProgrammatically = true;
      view.dispatch({
        changes: { from: 0, to: current.length, insert: nextValue },
      });
      isSyncingProgrammatically = false;
    },
    getValue() {
      return view.state.doc.toString();
    },
    setReadOnly(readOnly: boolean) {
      view.dispatch({
        effects: readOnlyCompartment.reconfigure(EditorState.readOnly.of(readOnly)),
      });
    },
    setDarkTheme(isDark: boolean) {
      view.dispatch({
        effects: themeCompartment.reconfigure(isDark ? oneDark : lightEditorTheme),
      });
    },
    destroy() {
      view.destroy();
    },
  };
}
