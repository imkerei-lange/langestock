/* Symbole als SVG-Pfade, 24 × 24 */

const PFADE = {
  hive: '<path d="M12 2 21 7v10l-9 5-9-5V7z"/>',
  tasks: '<path d="M4 6l2 2 3-4M4 16l2 2 3-4M13 6h7M13 17h7"/>',
  liste: '<path d="M4 4l2.600 1.500v3L4 10 1.400 8.500v-3zM4 14l2.600 1.500v3L4 20l-2.600-1.500v-3zM11 7h11M11 17h11"/>',
  year: '<path d="M5 20V11M12 20V4M19 20v-6"/>',
  durchsicht: '<circle cx="11" cy="11" r="7"/><path d="M16 16l5 5"/>',
  varroa: '<ellipse cx="12" cy="13" rx="7" ry="5"/><path d="M6 9 4 6M10 8 9 4M14 8l1-4M18 9l2-3M8 18l-2 3M16 18l2 3"/>',
  schieber: '<path d="M3 6h18v10H3zM9 20h6M12 16v4M7 10h.01M12 12h.01M16 9h.01"/>',
  behandlung: '<path d="M12 3c4 5 6 8 6 11a6 6 0 0 1-12 0c0-3 2-6 6-11zM12 11v6M9 14h6"/>',
  fuetterung: '<path d="M5 9h14l-1.500 11h-11zM8 9V5h8v4M8 14h8"/>',
  ernte: '<path d="M7 3h10v4H7zM6 7h12a2 2 0 0 1 1 2v10a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V9a2 2 0 0 1 1-2zM5 12h14"/>',
  koenigin: '<path d="M3 7l4 5 5-8 5 8 4-5-2 12H5z"/>',
  notiz: '<path d="M3 7h4l2-3h6l2 3h4v13H3z"/><circle cx="12" cy="13" r="4"/>',
  check: '<path d="M5 12l5 5 9-10"/>',
  edit: '<path d="M4 20l1-5L16 4l4 4L9 19z"/>',
};

export const symbol = name =>
  `<svg class="ic" viewBox="0 0 24 24" aria-hidden="true">${PFADE[name] || PFADE.notiz}</svg>`;
