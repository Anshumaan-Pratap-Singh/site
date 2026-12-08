// Admin Panel sections, in rail order. Icons use the same layered "aero-32-v8"
// art as the app rail (orbital-v21.js navArt): a faint tinted body, a main
// line, an optional solid accent and fine detail strokes. Overview and Tracker
// reuse the Dashboard and Firms art exactly so the two rails read as one.
export const ADMIN_PANEL_NAME="Admin Panel";
export const ICON_VERSION="aero-32-v8";

const LAYER={
  tint:' fill="currentColor" fill-opacity=".10"',
  line:'',
  solid:' fill="currentColor" stroke="none" fill-opacity=".85"',
  fine:' stroke-width="1.15" opacity=".83"'
};
const icon=(label,layers)=>'<svg viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="1.55" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" data-orb-icon="'+label+'" data-orb-art="'+ICON_VERSION+'">'+
  layers.map(([d,kind])=>'<path d="'+d+'"'+LAYER[kind]+'/>').join("")+'</svg>';

const art={
  overview:[["M4 19.5a12 12 0 1 1 24 0c0 3.5-2.5 6.5-6 6.5H10c-3.5 0-6-3-6-6.5Z","tint"],["M8.5 17a7.5 7.5 0 0 1 15 0M16 17l4.8-5.2","line"],["M16 14.9a2.1 2.1 0 1 0 0 4.2 2.1 2.1 0 1 0 0-4.2Z","solid"],["M11.5 22.5h9","fine"]],
  users:[["M5.5 27v-1.5a10.5 10.5 0 0 1 21 0V27Z","tint"],["M16 15.5a5.25 5.25 0 1 0 0-10.5 5.25 5.25 0 1 0 0 10.5ZM5.5 27v-1.5a10.5 10.5 0 0 1 21 0V27","line"],["M12.5 21.5c2.2-1 4.8-1 7 0","fine"]],
  finance:[["M16 3.5a12.5 12.5 0 1 1 0 25 12.5 12.5 0 1 1 0-25Z","tint"],["M20 11.6c-.8-1.4-2.3-2.1-4-2.1-2.3 0-4 1.2-4 3s1.7 2.6 4 3.1 4.2 1.4 4.2 3.3-1.8 3.4-4.2 3.4c-1.8 0-3.3-.8-4.1-2.3","line"],["M16 6.5v3M16 22.5v3","fine"]],
  analytics:[["M6 22l6-8 5 3.5 8.5-10V27H6Z","tint"],["M6 22l6-8 5 3.5 8.5-10","line"],["M25.5 5.7a1.8 1.8 0 1 0 0 3.6 1.8 1.8 0 1 0 0-3.6Z","solid"],["M4.5 27.5h23M4.5 4.5v23","fine"]],
  content:[["M8.5 3.5h10.5l5.5 5.5v16.5a3 3 0 0 1-3 3h-13a3 3 0 0 1-3-3v-19a3 3 0 0 1 3-3Z","tint"],["M19 3.5V9h5.5","line"],["M10.5 14.5h11M10.5 18.5h11M10.5 22.5h7","fine"]],
  tracker:[["M12 8V6.5A3 3 0 0 1 15 3.5h2a3 3 0 0 1 3 3V8","line"],["M8 8h16a4.5 4.5 0 0 1 4.5 4.5v11A4.5 4.5 0 0 1 24 28H8a4.5 4.5 0 0 1-4.5-4.5v-11A4.5 4.5 0 0 1 8 8Z","tint"],["M3.5 15.5c7.5 4 17.5 4 25 0","line"],["M14 17.5a1.5 1.5 0 0 1 1.5-1.5h1a1.5 1.5 0 0 1 1.5 1.5v2a1.5 1.5 0 0 1-1.5 1.5h-1a1.5 1.5 0 0 1-1.5-1.5Z","solid"]],
  systems:[["M7.5 4.5h17a3 3 0 0 1 3 3v3a3 3 0 0 1-3 3h-17a3 3 0 0 1-3-3v-3a3 3 0 0 1 3-3ZM7.5 18.5h17a3 3 0 0 1 3 3v3a3 3 0 0 1-3 3h-17a3 3 0 0 1-3-3v-3a3 3 0 0 1 3-3Z","tint"],["M9.2 7.7a1.3 1.3 0 1 0 0 2.6 1.3 1.3 0 1 0 0-2.6Zm0 14a1.3 1.3 0 1 0 0 2.6 1.3 1.3 0 1 0 0-2.6Z","solid"],["M14.5 9h8.5M14.5 23h8.5M16 13.5v5","fine"]],
  operations:[["M16 3.5l10.5 4v7.5c0 6.8-4.6 10.9-10.5 13.5C10.1 25.9 5.5 21.8 5.5 15V7.5Z","tint"],["M11.5 16l3.2 3.2 6.3-7","line"]]
};

export const navItems=[
  ["overview","Overview"],["users","Users"],["finance","Finance"],["analytics","Analytics"],
  ["content","Content"],["tracker","Tracker"],["systems","Systems"],["operations","Operations"]
].map(([id,label])=>({id,label,svg:icon(label,art[id])}));
