// Keep a selector and its expected element type together. Optional sections
// can be absent. Reject mismatched markup before binding wallet handlers.
/**
 * @template {Element} T
 * @param {ParentNode} root
 * @param {string} selector
 * @param {new () => T} kind
 * @returns {T | null}
 */
export function find<T extends Element>(root:ParentNode, selector:string, kind:new () => T):T|null {
  const node = root.querySelector(selector);
  if (node === null) return null;
  if (!(node instanceof kind)) throw Error('Unexpected control for '+selector);
  return node;
}

/**
 * @template {Element} T
 * @param {ParentNode} root
 * @param {string} selector
 * @param {new () => T} kind
 */
export function findAll<T extends Element>(root:ParentNode, selector:string, kind:new () => T):T[] {
  return Array.from(root.querySelectorAll(selector), node => {
    if (!(node instanceof kind)) throw Error('Unexpected control for '+selector);
    return node;
  });
}

/** @param {unknown} node */
export function isField(node:unknown) {
  return node instanceof HTMLInputElement || node instanceof HTMLTextAreaElement ||
    node instanceof HTMLSelectElement;
}

/** @param {HTMLFormElement} form */
export function textFields(form:HTMLFormElement) {
  // Never spread a File into a transaction or stringify it as a recipient.
  // File uploads are read explicitly by the actions that expect them.
  /** @type {Record<string,string>} */
  const fields:Record<string,string> = Object.create(null);
  for (const [name, value] of new FormData(form)) {
    if (typeof value === 'string') fields[name] = value;
  }
  return fields;
}

/** @param {HTMLFormElement} form @param {string} name */
export function upload(form:HTMLFormElement, name:string) {
  const input = form.elements.namedItem(name);
  if (!(input instanceof HTMLInputElement) || input.type !== 'file' || input.disabled)
    throw Error('File input unavailable. Reopen the form.');
  return input.files![0];
}
