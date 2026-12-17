import { act, type ReactNode } from "react";
import { createRoot, type Root } from "react-dom/client";

// Use the installed React DOM test utilities; no additional testing library is needed.
Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });

export function createRenderer() {
  let container: HTMLDivElement;
  let root: Root;

  beforeEach(() => {
    container = document.createElement("div");
    document.body.append(container);
    root = createRoot(container);
  });

  afterEach(async () => {
    await act(async () => root.unmount());
    container.remove();
  });

  return {
    get container() {
      return container;
    },
    async render(element: ReactNode) {
      await act(async () => root.render(element));
    },
    async unmount() {
      await act(async () => root.unmount());
    },
  };
}

export async function click(element: Element) {
  await act(async () => {
    element.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true }));
  });
}

export async function changeInput(input: HTMLInputElement, value: string) {
  await act(async () => {
    // Bypass React's value tracker to emulate a user editing the input.
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(input, value);
    input.dispatchEvent(new Event("input", { bubbles: true }));
  });
}
