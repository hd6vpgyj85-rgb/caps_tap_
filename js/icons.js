const ICONS = {
  cap: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"><path d="M3.5 14.5c0-5 3.8-9 8.5-9s8.5 4 8.5 9"/><path d="M2 14.5h13.5"/><path d="M15.5 12.5h4a2 2 0 0 1 2 2v1a2 2 0 0 1-2 2h-4z"/></svg>',
  shirt: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"><path d="M8.5 4 4 6.5l1.8 3.2L8.5 8.5V20h7V8.5l2.7 1.2L20 6.5 15.5 4h-1a2.5 2.5 0 0 1-5 0z"/></svg>',
  hoodie: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"><path d="M8.5 4 4 6.5l1.8 3.2L8.5 8.5V20h7V8.5l2.7 1.2L20 6.5 15.5 4c-1 1.6-2.2 2.4-3.5 2.4S9.5 5.6 8.5 4z"/><path d="M9.5 13.5h5"/><circle cx="10.5" cy="10.5" r=".4" fill="currentColor"/><circle cx="13.5" cy="10.5" r=".4" fill="currentColor"/></svg>',
  sandal: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"><ellipse cx="12" cy="14.5" rx="8" ry="4.2"/><path d="M6.5 11.3c1.3-2 3.3-3.1 5.5-3.1s4.2 1.1 5.5 3.1"/></svg>',
  bag: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"><path d="M6 7.5h12l1 13H5z"/><path d="M9 7.5V6a3 3 0 0 1 6 0v1.5"/></svg>',
  tag: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"><path d="M3 11.5 11.5 3H17a2 2 0 0 1 2 2v5.5L10.5 19a2 2 0 0 1-2.8 0l-4.2-4.2a2 2 0 0 1 0-2.8z"/><circle cx="14.5" cy="7.5" r="1" fill="currentColor"/></svg>',
};

const ICON_LABELS = {
  cap: 'Gorra',
  shirt: 'Playera',
  hoodie: 'Hoodie',
  sandal: 'Crocs / Sandalia',
  bag: 'Bolsa',
  tag: 'General',
};

function getIconSvg(key) {
  return ICONS[key] || ICONS.tag;
}
