export const sermonBlockTags = Object.freeze({ heading: 'h4', text: 'p', scripture: 'blockquote', blank: 'p' });

export function renderSermonBlocks(root, blocks) {
  const document = root.ownerDocument;
  for (const block of blocks) {
    const item = document.createElement(sermonBlockTags[block.type]);
    item.textContent = block.text;
    if (block.type !== 'blank') {
      root.append(item);
      continue;
    }
    const label = document.createElement('label');
    const input = document.createElement('input');
    input.maxLength = 1000;
    input.autocomplete = 'off';
    input.placeholder = 'Reflect here (temporary)';
    label.append(item, input);
    root.append(label);
  }
}
