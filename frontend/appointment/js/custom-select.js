let nextSelectId = 0;

export function initCustomSelect(select) {
  if (!select || select.dataset.customSelectReady === 'true') return null;

  const fieldLabel = select.closest('.form-group')?.querySelector('label')?.textContent.trim() || 'Select an option';
  const labelElement = select.closest('.form-group')?.querySelector('label');
  const listId = `${select.id || 'custom-select'}-options-${++nextSelectId}`;
  const wrapper = document.createElement('div');
  wrapper.className = 'custom-select';
  select.before(wrapper);
  wrapper.append(select);
  select.classList.add('custom-select-native');
  select.setAttribute('aria-hidden', 'true');
  select.tabIndex = -1;
  select.dataset.customSelectReady = 'true';

  const trigger = document.createElement('button');
  trigger.type = 'button';
  trigger.id = `${select.id || 'custom-select'}-trigger`;
  trigger.className = 'custom-select-trigger';
  trigger.setAttribute('role', 'combobox');
  trigger.setAttribute('aria-haspopup', 'listbox');
  trigger.setAttribute('aria-expanded', 'false');
  trigger.setAttribute('aria-controls', listId);
  trigger.setAttribute('aria-label', fieldLabel);
  if (labelElement) labelElement.htmlFor = trigger.id;

  const value = document.createElement('span');
  value.className = 'custom-select-value';
  const chevron = document.createElement('span');
  chevron.className = 'custom-select-chevron';
  chevron.setAttribute('aria-hidden', 'true');
  chevron.textContent = '⌄';
  trigger.append(value, chevron);

  const menu = document.createElement('div');
  menu.className = 'custom-select-menu';
  menu.id = listId;
  menu.setAttribute('role', 'listbox');
  menu.setAttribute('aria-label', fieldLabel);
  menu.hidden = true;
  wrapper.append(trigger, menu);

  function close({ returnFocus = false } = {}) {
    menu.hidden = true;
    trigger.setAttribute('aria-expanded', 'false');
    wrapper.classList.remove('is-open');
    if (returnFocus) trigger.focus();
  }

  function openMenu() {
    if (select.disabled) return;
    document.querySelectorAll('.custom-select.is-open').forEach((other) => {
      if (other !== wrapper) other.querySelector('.custom-select-trigger')?.click();
    });
    menu.hidden = false;
    trigger.setAttribute('aria-expanded', 'true');
    wrapper.classList.add('is-open');
    const selected = menu.querySelector('[aria-selected="true"]') || menu.querySelector('[role="option"]');
    selected?.focus();
  }

  function render() {
    trigger.disabled = select.disabled;
    const selectedOption = select.selectedOptions[0] || select.options[0];
    const selectedLabel = selectedOption?.textContent.trim() || `Choose ${fieldLabel.toLowerCase()}`;
    value.textContent = selectedLabel;
    trigger.setAttribute('aria-valuetext', selectedLabel);
    menu.replaceChildren();

    const options = [...select.options].filter((option) => !option.disabled && option.value !== '');
    if (!options.length) {
      const message = document.createElement('div');
      message.className = 'custom-select-empty';
      message.textContent = selectedLabel || 'No options available';
      menu.append(message);
      return;
    }

    options.forEach((option) => {
      const item = document.createElement('button');
      item.type = 'button';
      item.className = 'custom-select-option';
      item.setAttribute('role', 'option');
      item.setAttribute('aria-selected', String(option.value === select.value));
      item.textContent = option.textContent.trim();
      item.addEventListener('click', () => {
        select.value = option.value;
        select.dispatchEvent(new Event('change', { bubbles: true }));
        render();
        close({ returnFocus: true });
      });
      menu.append(item);
    });
  }

  trigger.addEventListener('click', () => {
    if (wrapper.classList.contains('is-open')) close();
    else openMenu();
  });
  trigger.addEventListener('keydown', (event) => {
    if (['ArrowDown', 'ArrowUp', 'Enter', ' '].includes(event.key)) {
      event.preventDefault();
      openMenu();
    }
  });

  menu.addEventListener('keydown', (event) => {
    const options = [...menu.querySelectorAll('[role="option"]')];
    const currentIndex = options.indexOf(document.activeElement);
    if (event.key === 'Escape') {
      event.preventDefault();
      close({ returnFocus: true });
    } else if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      const direction = event.key === 'ArrowDown' ? 1 : -1;
      options[(currentIndex + direction + options.length) % options.length]?.focus();
    } else if (event.key === 'Home') {
      event.preventDefault();
      options[0]?.focus();
    } else if (event.key === 'End') {
      event.preventDefault();
      options.at(-1)?.focus();
    }
  });

  document.addEventListener('pointerdown', (event) => {
    if (!wrapper.contains(event.target)) close();
  });
  select.addEventListener('change', render);

  const observer = new MutationObserver(render);
  observer.observe(select, { childList: true, subtree: true, attributes: true, attributeFilter: ['disabled', 'selected'] });
  render();

  return { render, close };
}
