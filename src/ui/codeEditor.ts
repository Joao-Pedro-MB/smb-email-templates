import { html } from '@codemirror/lang-html';
import { Compartment, EditorState } from '@codemirror/state';
import { oneDark } from '@codemirror/theme-one-dark';
import { EditorView } from '@codemirror/view';
import { basicSetup } from 'codemirror';

export interface HtmlCodeEditorHandle {
  setValue: (nextValue: string) => void;
  getValue: () => string;
  setReadOnly: (readOnly: boolean) => void;
  destroy: () => void;
}

/**
 * Modern CodeMirror 6 HTML editor adapter replacing the legacy vendored 2020 CodeMirror 5 bundle.
 */
export function createHtmlCodeEditor(
  parent: HTMLElement,
  initialValue: string,
  onUserChange: (value: string) => void
): HtmlCodeEditorHandle {
  const readOnlyCompartment = new Compartment();
  let isSyncingProgrammatically = false;

  const updateListener = EditorView.updateListener.of((update) => {
    if (update.docChanged && !isSyncingProgrammatically) {
      onUserChange(update.state.doc.toString());
    }
  });

  const editorTheme = EditorView.theme({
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
        oneDark,
        editorTheme,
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
    destroy() {
      view.destroy();
    },
  };
}
