export type ColorThemeId =
  | 'vivid-dark'
  | 'vivid-light'
  | 'default-dark'
  | 'default-light'
  | 'oled'
  | 'midnight'
  | 'sepia-light'
  | 'sepia-dark'
  | 'hc-dark'
  | 'hc-light'
  | 'fluent-dark'
  | 'fluent-light'
  | 'apple-dark'
  | 'apple-light'
  | 'google-dark'
  | 'google-light'
  | 'outlook-dark'
  | 'outlook-light'
  | 'proton-dark'
  | 'proton-light'
  | 'nord'
  | 'dracula'
  | 'catppuccin-mocha'
  | 'catppuccin-latte'
  | 'solarized-dark'
  | 'solarized-light'
  | 'tokyo-night'
  | 'rose-pine'
  | 'github-dark'
  | 'github-light';

export type ThemeCategory = 'standard' | 'brand' | 'editor';

export interface ThemePreset {
  id: ColorThemeId;
  label: string;
  description: string;
  category: ThemeCategory;
  isDark: boolean;
  counterpartId: ColorThemeId;
  bgBase: string;
  bgSurface: string;
  bgElevated: string;
  bgHover: string;
  bgActive: string;
  border: string;
  borderStrong: string;
  textPrimary: string;
  textSecondary: string;
  textMuted: string;
  accentDefault: string;
  accentHover: string;
  linkColor: string;
  emailQuote: string;
  headerBg: string;
  headerText: string;
}

const RAW_PRESETS: readonly ThemePreset[] = [
  // Standard & Comfort
  {
    id: 'vivid-dark', label: 'Vivid Dark', description: 'Neutral graphite, bright blue', category: 'standard', isDark: true, counterpartId: 'vivid-light',
    bgBase: '#18191a', bgSurface: '#18191a', bgElevated: '#232425', bgHover: '#2a2b2c', bgActive: '#303132',
    border: '#292a2b', borderStrong: '#3a3b3c', textPrimary: '#f3f3f2', textSecondary: '#c5c6c3', textMuted: '#a0a19e',
    accentDefault: '#0969da', accentHover: '#085fc4', linkColor: '#5ca3ff', emailQuote: '#3a3b3c',
    headerBg: 'linear-gradient(#222324, #222324)', headerText: '#f3f3f2',
  },
  {
    id: 'vivid-light', label: 'Vivid Light', description: 'Paper white, bright blue', category: 'standard', isDark: false, counterpartId: 'vivid-dark',
    bgBase: '#ffffff', bgSurface: '#ffffff', bgElevated: '#f5f5f5', bgHover: '#efefee', bgActive: '#e8e8e8',
    border: '#e6e6e2', borderStrong: '#d9d9d6', textPrimary: '#202120', textSecondary: '#4b4c49', textMuted: '#72736f',
    accentDefault: '#0969da', accentHover: '#085fc4', linkColor: '#0969da', emailQuote: '#d9d9d6',
    headerBg: 'linear-gradient(#e4e4e2, #e4e4e2)', headerText: '#202120',
  },
  {
    id: 'default-dark', label: 'AirSend Dark', description: 'Classic neutral gray', category: 'standard', isDark: true, counterpartId: 'default-light',
    bgBase: '#1f1f1f', bgSurface: '#181818', bgElevated: '#252525', bgHover: '#282828', bgActive: '#333333',
    border: '#2b2b2b', borderStrong: '#404040', textPrimary: '#f3f3f3', textSecondary: '#d4d4d4', textMuted: '#8e8e93',
    accentDefault: '#0078d4', accentHover: '#106ebe', linkColor: '#5599dd', emailQuote: '#404040',
    headerBg: 'linear-gradient(90deg, #092244, #0c3160, #091e38)', headerText: '#ffffff',
  },
  {
    id: 'default-light', label: 'AirSend Light', description: 'Crisp bright surface', category: 'standard', isDark: false, counterpartId: 'default-dark',
    bgBase: '#ffffff', bgSurface: '#f8f8f8', bgElevated: '#f0f0f0', bgHover: '#eaeaea', bgActive: '#c7e0f4',
    border: '#e5e5e5', borderStrong: '#cccccc', textPrimary: '#242424', textSecondary: '#4b5563', textMuted: '#6b7280',
    accentDefault: '#0078d4', accentHover: '#106ebe', linkColor: '#0078d4', emailQuote: '#d1d5db',
    headerBg: 'linear-gradient(90deg, #004578, #005a9e, #003056)', headerText: '#ffffff',
  },
  {
    id: 'oled', label: 'OLED Black', description: 'True pitch black', category: 'standard', isDark: true, counterpartId: 'default-light',
    bgBase: '#000000', bgSurface: '#050505', bgElevated: '#0f0f10', bgHover: '#171719', bgActive: '#1f2227',
    border: '#1c1c1f', borderStrong: '#2f2f35', textPrimary: '#fafafa', textSecondary: '#d4d4d8', textMuted: '#71717a',
    accentDefault: '#3b82f6', accentHover: '#2563eb', linkColor: '#60a5fa', emailQuote: '#3f3f46',
    headerBg: 'linear-gradient(90deg, #000000, #08080a, #000000)', headerText: '#ffffff',
  },
  {
    id: 'midnight', label: 'Midnight Slate', description: 'Soft blue-gray dim', category: 'standard', isDark: true, counterpartId: 'default-light',
    bgBase: '#0f172a', bgSurface: '#0b1120', bgElevated: '#1e293b', bgHover: '#243248', bgActive: '#1e3a5f',
    border: '#1e293b', borderStrong: '#334155', textPrimary: '#f1f5f9', textSecondary: '#cbd5e1', textMuted: '#94a3b8',
    accentDefault: '#38bdf8', accentHover: '#0ea5e9', linkColor: '#7dd3fc', emailQuote: '#334155',
    headerBg: 'linear-gradient(90deg, #080d1a, #0f172a, #172554)', headerText: '#f8fafc',
  },
  {
    id: 'sepia-light', label: 'Warm Paper', description: 'Low-blue-light sepia', category: 'standard', isDark: false, counterpartId: 'sepia-dark',
    bgBase: '#f7f1e3', bgSurface: '#efe6d2', bgElevated: '#e7dcc3', bgHover: '#dfd2b5', bgActive: '#d6c3a3',
    border: '#d6c9b0', borderStrong: '#bda98a', textPrimary: '#33291f', textSecondary: '#544536', textMuted: '#7a6855',
    accentDefault: '#9c5221', accentHover: '#7f4219', linkColor: '#8c4417', emailQuote: '#c7b59a',
    headerBg: 'linear-gradient(90deg, #4b392a, #5c4632, #3e2f22)', headerText: '#fbf6ec',
  },
  {
    id: 'sepia-dark', label: 'Warm Sepia Dark', description: 'Cozy espresso tone', category: 'standard', isDark: true, counterpartId: 'sepia-light',
    bgBase: '#241e17', bgSurface: '#1c1711', bgElevated: '#2f271e', bgHover: '#3a3025', bgActive: '#483a2c',
    border: '#3b3126', borderStrong: '#524435', textPrimary: '#f3e9d8', textSecondary: '#d8c9b2', textMuted: '#a6937a',
    accentDefault: '#d98a4e', accentHover: '#c47439', linkColor: '#eab07d', emailQuote: '#5c4b39',
    headerBg: 'linear-gradient(90deg, #17120d, #261e16, #140f0b)', headerText: '#f3e9d8',
  },
  {
    id: 'hc-dark', label: 'High Contrast Dark', description: 'WCAG AAA crisp black', category: 'standard', isDark: true, counterpartId: 'hc-light',
    bgBase: '#000000', bgSurface: '#000000', bgElevated: '#0a0a0a', bgHover: '#1a1a1a', bgActive: '#003a70',
    border: '#767676', borderStrong: '#ffffff', textPrimary: '#ffffff', textSecondary: '#f5f5f5', textMuted: '#d4d4d4',
    accentDefault: '#ffff00', accentHover: '#e6e600', linkColor: '#3ff23f', emailQuote: '#1aebff',
    headerBg: 'linear-gradient(90deg, #000000, #000000)', headerText: '#ffffff',
  },
  {
    id: 'hc-light', label: 'High Contrast Light', description: 'WCAG AAA crisp white', category: 'standard', isDark: false, counterpartId: 'hc-dark',
    bgBase: '#ffffff', bgSurface: '#ffffff', bgElevated: '#f2f2f2', bgHover: '#e0e0e0', bgActive: '#cde8ff',
    border: '#262626', borderStrong: '#000000', textPrimary: '#000000', textSecondary: '#111111', textMuted: '#333333',
    accentDefault: '#0000cc', accentHover: '#000099', linkColor: '#0000ee', emailQuote: '#000000',
    headerBg: 'linear-gradient(90deg, #000000, #1a1a1a)', headerText: '#ffffff',
  },

  // Brand-Native Palettes
  {
    id: 'fluent-dark', label: 'Windows Fluent Dark', description: 'Windows 11 charcoal', category: 'brand', isDark: true, counterpartId: 'fluent-light',
    bgBase: '#202020', bgSurface: '#1c1c1c', bgElevated: '#2b2b2b', bgHover: '#323232', bgActive: '#1f364d',
    border: '#323232', borderStrong: '#454545', textPrimary: '#ffffff', textSecondary: '#d1d1d1', textMuted: '#9e9e9e',
    accentDefault: '#4cc2ff', accentHover: '#29b2ff', linkColor: '#60cdff', emailQuote: '#4a4a4a',
    headerBg: 'linear-gradient(90deg, #1a1f26, #202730, #181c22)', headerText: '#ffffff',
  },
  {
    id: 'fluent-light', label: 'Windows Fluent Light', description: 'Windows 11 Mica tint', category: 'brand', isDark: false, counterpartId: 'fluent-dark',
    bgBase: '#f9f9f9', bgSurface: '#f3f3f3', bgElevated: '#ffffff', bgHover: '#eaeaea', bgActive: '#dcebfa',
    border: '#e5e5e5', borderStrong: '#d1d1d1', textPrimary: '#1a1a1a', textSecondary: '#454545', textMuted: '#6e6e6e',
    accentDefault: '#0067c0', accentHover: '#005a9e', linkColor: '#0067c0', emailQuote: '#c7c7c7',
    headerBg: 'linear-gradient(90deg, #eff4f9, #e8eef5, #f0f4f8)', headerText: '#1a1a1a',
  },
  {
    id: 'apple-dark', label: 'macOS Graphite', description: 'Apple Mail dark chrome', category: 'brand', isDark: true, counterpartId: 'apple-light',
    bgBase: '#1e1e20', bgSurface: '#252528', bgElevated: '#2c2c30', bgHover: '#36363a', bgActive: '#0a4a8f',
    border: '#38383c', borderStrong: '#4a4a4f', textPrimary: '#f5f5f7', textSecondary: '#d1d1d6', textMuted: '#98989d',
    accentDefault: '#0a84ff', accentHover: '#0070e0', linkColor: '#64d2ff', emailQuote: '#48484a',
    headerBg: 'linear-gradient(90deg, #252528, #28282b, #232326)', headerText: '#f5f5f7',
  },
  {
    id: 'apple-light', label: 'macOS Light', description: 'Apple Mail vibrancy', category: 'brand', isDark: false, counterpartId: 'apple-dark',
    bgBase: '#ffffff', bgSurface: '#f4f4f6', bgElevated: '#ffffff', bgHover: '#e8e8ec', bgActive: '#dce9fa',
    border: '#e2e2e6', borderStrong: '#ceced4', textPrimary: '#1d1d1f', textSecondary: '#48484a', textMuted: '#6e6e73',
    accentDefault: '#007aff', accentHover: '#0066d6', linkColor: '#007aff', emailQuote: '#c7c7cc',
    headerBg: 'linear-gradient(90deg, #f2f2f5, #ececf0, #f2f2f5)', headerText: '#1d1d1f',
  },
  {
    id: 'google-dark', label: 'Gmail Dark', description: 'Material You tonal', category: 'brand', isDark: true, counterpartId: 'google-light',
    bgBase: '#1b1b1d', bgSurface: '#131314', bgElevated: '#28292c', bgHover: '#303134', bgActive: '#004a77',
    border: '#3c4043', borderStrong: '#5f6368', textPrimary: '#e3e3e3', textSecondary: '#c4c7c5', textMuted: '#8e918f',
    accentDefault: '#a8c7fa', accentHover: '#7cacf8', linkColor: '#8ab4f8', emailQuote: '#5f6368',
    headerBg: 'linear-gradient(90deg, #131314, #17181a, #131314)', headerText: '#e3e3e3',
  },
  {
    id: 'google-light', label: 'Gmail Light', description: 'Material You cloud', category: 'brand', isDark: false, counterpartId: 'google-dark',
    bgBase: '#ffffff', bgSurface: '#f6f8fc', bgElevated: '#eaf1fb', bgHover: '#e1e7f0', bgActive: '#d3e3fd',
    border: '#e1e3e1', borderStrong: '#c4c7c5', textPrimary: '#1f1f1f', textSecondary: '#444746', textMuted: '#5e5e5e',
    accentDefault: '#0b57d0', accentHover: '#0842a0', linkColor: '#0b57d0', emailQuote: '#dadce0',
    headerBg: 'linear-gradient(90deg, #f6f8fc, #f1f5fb, #f6f8fc)', headerText: '#1f1f1f',
  },
  {
    id: 'outlook-dark', label: 'Outlook Dark', description: 'Microsoft 365 slate', category: 'brand', isDark: true, counterpartId: 'outlook-light',
    bgBase: '#1f1f1f', bgSurface: '#141414', bgElevated: '#292929', bgHover: '#323232', bgActive: '#0c3b5e',
    border: '#333333', borderStrong: '#484848', textPrimary: '#ffffff', textSecondary: '#d6d6d6', textMuted: '#999999',
    accentDefault: '#0f6cbd', accentHover: '#115ea3', linkColor: '#479ef5', emailQuote: '#484848',
    headerBg: 'linear-gradient(90deg, #0a2e5c, #0f4487, #082447)', headerText: '#ffffff',
  },
  {
    id: 'outlook-light', label: 'Outlook Light', description: 'Microsoft 365 crisp', category: 'brand', isDark: false, counterpartId: 'outlook-dark',
    bgBase: '#ffffff', bgSurface: '#f5f5f5', bgElevated: '#fafafa', bgHover: '#ebebeb', bgActive: '#cfe4fa',
    border: '#e0e0e0', borderStrong: '#c7c7c7', textPrimary: '#242424', textSecondary: '#424242', textMuted: '#616161',
    accentDefault: '#0f6cbd', accentHover: '#115ea3', linkColor: '#0f6cbd', emailQuote: '#c7c7c7',
    headerBg: 'linear-gradient(90deg, #0f4c8c, #0f6cbd, #0a3c70)', headerText: '#ffffff',
  },
  {
    id: 'proton-dark', label: 'Proton Carbon', description: 'Deep indigo-obsidian', category: 'brand', isDark: true, counterpartId: 'proton-light',
    bgBase: '#191927', bgSurface: '#16141c', bgElevated: '#252336', bgHover: '#2e2b42', bgActive: '#3b3360',
    border: '#34314a', borderStrong: '#4a4566', textPrimary: '#f5f4f8', textSecondary: '#cfcde0', textMuted: '#8f8ba8',
    accentDefault: '#6d4aff', accentHover: '#5b3ce0', linkColor: '#9c82ff', emailQuote: '#4a4566',
    headerBg: 'linear-gradient(90deg, #16141c, #1f1a33, #16141c)', headerText: '#f5f4f8',
  },
  {
    id: 'proton-light', label: 'Proton Snow', description: 'Clean lavender mist', category: 'brand', isDark: false, counterpartId: 'proton-dark',
    bgBase: '#ffffff', bgSurface: '#f5f4f9', bgElevated: '#f0eef7', bgHover: '#e5e2f0', bgActive: '#e6e0ff',
    border: '#e2dfec', borderStrong: '#c7c2db', textPrimary: '#0c0c14', textSecondary: '#3b3852', textMuted: '#696582',
    accentDefault: '#6d4aff', accentHover: '#5b3ce0', linkColor: '#5b3ce0', emailQuote: '#cbc6df',
    headerBg: 'linear-gradient(90deg, #f5f4f9, #efecf8, #f5f4f9)', headerText: '#1b1830',
  },

  // Classic / Editor Themes
  {
    id: 'nord', label: 'Nord', description: 'Arctic blue-gray', category: 'editor', isDark: true, counterpartId: 'default-light',
    bgBase: '#2e3440', bgSurface: '#242933', bgElevated: '#3b4252', bgHover: '#434c5e', bgActive: '#4c566a',
    border: '#3b4252', borderStrong: '#4c566a', textPrimary: '#eceff4', textSecondary: '#d8dee9', textMuted: '#9aa5b8',
    accentDefault: '#88c0d0', accentHover: '#81a1c1', linkColor: '#88c0d0', emailQuote: '#4c566a',
    headerBg: 'linear-gradient(90deg, #242933, #2e3440, #242933)', headerText: '#eceff4',
  },
  {
    id: 'dracula', label: 'Dracula', description: 'Vibrant dark violet', category: 'editor', isDark: true, counterpartId: 'default-light',
    bgBase: '#282a36', bgSurface: '#1e1f29', bgElevated: '#343746', bgHover: '#3d4052', bgActive: '#44475a',
    border: '#3a3d4e', borderStrong: '#6272a4', textPrimary: '#f8f8f2', textSecondary: '#e2e2dc', textMuted: '#9aa5c4',
    accentDefault: '#bd93f9', accentHover: '#a272f5', linkColor: '#8be9fd', emailQuote: '#6272a4',
    headerBg: 'linear-gradient(90deg, #191a21, #282a36, #21222c)', headerText: '#f8f8f2',
  },
  {
    id: 'catppuccin-mocha', label: 'Catppuccin Mocha', description: 'Warm pastel dark', category: 'editor', isDark: true, counterpartId: 'catppuccin-latte',
    bgBase: '#1e1e2e', bgSurface: '#181825', bgElevated: '#26263a', bgHover: '#313244', bgActive: '#3b3d54',
    border: '#313244', borderStrong: '#45475a', textPrimary: '#cdd6f4', textSecondary: '#bac2de', textMuted: '#9399b2',
    accentDefault: '#cba6f7', accentHover: '#b48bf5', linkColor: '#89b4fa', emailQuote: '#585b70',
    headerBg: 'linear-gradient(90deg, #11111b, #181825, #1e1e2e)', headerText: '#cdd6f4',
  },
  {
    id: 'catppuccin-latte', label: 'Catppuccin Latte', description: 'Soft pastel light', category: 'editor', isDark: false, counterpartId: 'catppuccin-mocha',
    bgBase: '#eff1f5', bgSurface: '#e6e9ef', bgElevated: '#dce0e8', bgHover: '#ccd0da', bgActive: '#bcc0cc',
    border: '#ccd0da', borderStrong: '#acb0be', textPrimary: '#4c4f69', textSecondary: '#5c5f77', textMuted: '#7c7f93',
    accentDefault: '#8839ef', accentHover: '#7028d1', linkColor: '#1e66f5', emailQuote: '#9ca0b0',
    headerBg: 'linear-gradient(90deg, #dce0e8, #e6e9ef, #dce0e8)', headerText: '#4c4f69',
  },
  {
    id: 'solarized-dark', label: 'Solarized Dark', description: 'Precision teal-dark', category: 'editor', isDark: true, counterpartId: 'solarized-light',
    bgBase: '#002b36', bgSurface: '#00212b', bgElevated: '#073642', bgHover: '#0c4352', bgActive: '#105363',
    border: '#0d414f', borderStrong: '#2a5a68', textPrimary: '#eee8d5', textSecondary: '#b5c2c2', textMuted: '#839496',
    accentDefault: '#268bd2', accentHover: '#1f76b5', linkColor: '#2aa198', emailQuote: '#586e75',
    headerBg: 'linear-gradient(90deg, #001c24, #073642, #00212b)', headerText: '#fdf6e3',
  },
  {
    id: 'solarized-light', label: 'Solarized Light', description: 'Classic cream light', category: 'editor', isDark: false, counterpartId: 'solarized-dark',
    bgBase: '#fdf6e3', bgSurface: '#eee8d5', bgElevated: '#e4dec9', bgHover: '#d9d2bc', bgActive: '#cbc3aa',
    border: '#d6ceb8', borderStrong: '#b8b099', textPrimary: '#073642', textSecondary: '#586e75', textMuted: '#657b83',
    accentDefault: '#268bd2', accentHover: '#1f76b5', linkColor: '#2aa198', emailQuote: '#93a1a1',
    headerBg: 'linear-gradient(90deg, #073642, #0c4756, #002b36)', headerText: '#fdf6e3',
  },
  {
    id: 'tokyo-night', label: 'Tokyo Night', description: 'Crisp neon dusk', category: 'editor', isDark: true, counterpartId: 'default-light',
    bgBase: '#1a1b26', bgSurface: '#16161e', bgElevated: '#24283b', bgHover: '#292e42', bgActive: '#33467c',
    border: '#292e42', borderStrong: '#414868', textPrimary: '#c0caf5', textSecondary: '#a9b1d6', textMuted: '#737aa2',
    accentDefault: '#7aa2f7', accentHover: '#5d8ef5', linkColor: '#7dcfff', emailQuote: '#565f89',
    headerBg: 'linear-gradient(90deg, #12121a, #1a1b26, #1f2335)', headerText: '#c0caf5',
  },
  {
    id: 'rose-pine', label: 'Rosé Pine', description: 'Soho muted plum', category: 'editor', isDark: true, counterpartId: 'default-light',
    bgBase: '#191724', bgSurface: '#14121d', bgElevated: '#26233a', bgHover: '#2e2a45', bgActive: '#403d52',
    border: '#2c2842', borderStrong: '#403d52', textPrimary: '#e0def4', textSecondary: '#c4c0de', textMuted: '#908caa',
    accentDefault: '#ebbcba', accentHover: '#e0a5a2', linkColor: '#9ccfd8', emailQuote: '#524f67',
    headerBg: 'linear-gradient(90deg, #12101a, #1f1d2e, #191724)', headerText: '#e0def4',
  },
  {
    id: 'github-dark', label: 'GitHub Dark', description: 'Developer slate', category: 'editor', isDark: true, counterpartId: 'github-light',
    bgBase: '#0d1117', bgSurface: '#010409', bgElevated: '#161b22', bgHover: '#21262d', bgActive: '#1f3652',
    border: '#30363d', borderStrong: '#484f58', textPrimary: '#f0f6fc', textSecondary: '#c9d1d9', textMuted: '#8b949e',
    accentDefault: '#2f81f7', accentHover: '#1f6feb', linkColor: '#58a6ff', emailQuote: '#3d444d',
    headerBg: 'linear-gradient(90deg, #010409, #0d1117, #161b22)', headerText: '#f0f6fc',
  },
  {
    id: 'github-light', label: 'GitHub Light', description: 'Clean crisp paper', category: 'editor', isDark: false, counterpartId: 'github-dark',
    bgBase: '#ffffff', bgSurface: '#f6f8fa', bgElevated: '#eef1f4', bgHover: '#eaeef2', bgActive: '#ddf4ff',
    border: '#d0d7de', borderStrong: '#afb8c1', textPrimary: '#1f2328', textSecondary: '#424a53', textMuted: '#656d76',
    accentDefault: '#0969da', accentHover: '#0550ae', linkColor: '#0969da', emailQuote: '#d0d7de',
    headerBg: 'linear-gradient(90deg, #24292f, #2c333b, #1f2328)', headerText: '#ffffff',
  },
];

function hexToRgb(hex: string): [number, number, number] {
  const num = parseInt(hex.replace('#', ''), 16);
  return [(num >> 16) & 255, (num >> 8) & 255, num & 255];
}

const toHexColor = (rgb: readonly number[]): string =>
  `#${rgb.map((c) => Math.round(c).toString(16).padStart(2, '0')).join('')}`;

function relativeLuminance(hex: string): number {
  const [r, g, b] = hexToRgb(hex).map((c) => {
    const v = c / 255;
    return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export function contrastRatio(a: string, b: string): number {
  const [low, high] = [relativeLuminance(a), relativeLuminance(b)].sort((x, y) => x - y);
  return (high + 0.05) / (low + 0.05);
}

export function readableOn(color: string, backgrounds: readonly string[], minimum: number, isDark: boolean): string {
  const from = hexToRgb(color);
  const goal = isDark ? 255 : 0;
  for (let step = 0; step <= 20; step++) {
    const candidate = toHexColor(from.map((c) => c + (goal - c) * (step / 20)));
    if (backgrounds.every((background) => contrastRatio(candidate, background) >= minimum)) return candidate;
  }
  return isDark ? '#ffffff' : '#000000';
}

export const presetBackgrounds = (preset: ThemePreset): string[] => [
  preset.bgBase,
  preset.bgSurface,
  preset.bgElevated,
  preset.bgHover,
];

function withReadableText(preset: ThemePreset): ThemePreset {
  const backgrounds = presetBackgrounds(preset);
  const readable = (color: string, minimum: number) => readableOn(color, backgrounds, minimum, preset.isDark);
  return {
    ...preset,
    textPrimary: readable(preset.textPrimary, 7),
    // Selected rows use these two, so they must read on that colour as well.
    textSecondary: readableOn(readable(preset.textSecondary, 5.5), [...backgrounds, preset.bgActive], 4.5, preset.isDark),
    textMuted: readable(preset.textMuted, 4.5),
    linkColor: readableOn(preset.linkColor, [...backgrounds, preset.bgActive], 4.5, preset.isDark),
  };
}

export const THEME_PRESETS: readonly ThemePreset[] = RAW_PRESETS.map(withReadableText);

const PRESET_MAP = new Map<ColorThemeId, ThemePreset>(THEME_PRESETS.map((p) => [p.id, p]));

export function getThemePreset(id?: string): ThemePreset {
  if (id && PRESET_MAP.has(id as ColorThemeId)) {
    return PRESET_MAP.get(id as ColorThemeId)!;
  }
  return THEME_PRESETS[0];
}

export function isValidHexColor(value: string): boolean {
  return /^#[0-9a-fA-F]{6}$/.test(value.trim());
}

export function computeAccentTokens(hex: string, isDark: boolean) {
  const safe = isValidHexColor(hex) ? hex.trim() : '#0078d4';
  const [r, g, b] = hexToRgb(safe);
  const darken = (c: number) => Math.max(0, Math.round(c * 0.85));
  const toHex = (c: number) => c.toString(16).padStart(2, '0');
  const hover = `#${toHex(darken(r))}${toHex(darken(g))}${toHex(darken(b))}`;
  const soft = `rgba(${r}, ${g}, ${b}, ${isDark ? 0.22 : 0.14})`;
  const softStrong = `rgba(${r}, ${g}, ${b}, ${isDark ? 0.34 : 0.22})`;
  const contrast = contrastRatio(safe, '#ffffff') >= 3.4 ? '#ffffff' : '#111111';
  return { hex: safe, hover, soft, softStrong, contrast };
}
