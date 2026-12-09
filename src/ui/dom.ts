type Child = Node | string;

export function el<K extends keyof HTMLElementTagNameMap>(
  tag: K, props: Partial<Record<string, string>> = {}, ...children: Child[]
): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  for (const [key, value] of Object.entries(props)) {
    if (value === undefined) continue;
    if (key === 'class') node.className = value;
    else node.setAttribute(key, value);
  }
  node.append(...children);
  return node;
}

export function button(label: string, onClick: () => void, props: Partial<Record<string, string>> = {}): HTMLButtonElement {
  const node = el('button', { type: 'button', ...props }, label);
  node.addEventListener('click', onClick);
  return node;
}

export function select<T extends string>(label: string, options: Record<T, string>, value: T, onChange: (value: T) => void): HTMLLabelElement {
  const input = el('select', { 'aria-label': label });
  for (const [key, text] of Object.entries(options) as [T, string][]) {
    const option = el('option', { value: key }, text);
    option.selected = key === value;
    input.append(option);
  }
  input.addEventListener('change', () => onChange(input.value as T));
  return el('label', {}, el('span', {}, label), input);
}
