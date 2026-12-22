import { LETTER_D, WORDMARK } from './brand-paths';

/** Logotipo completo. As cores seguem o tema. */
export function Logo({ height = 40 }: { height?: number }) {
  return (
    <svg className="logo" height={height} viewBox="16 16 770 256" role="img" aria-label="Dada">
      <path d={WORDMARK} fillRule="evenodd" />
      <circle cx="39.5" cy="91.5" r="20.5" />
    </svg>
  );
}

/** Símbolo do ícone. O ponto se mexe conforme o momento. */
export function Mark({ size = 96, mood = 'calmo' }: { size?: number; mood?: 'calmo' | 'festa' }) {
  return (
    <svg className={`mark mark-${mood}`} width={size} height={size} viewBox="0 0 163 163" aria-hidden>
      <rect width="163" height="163" rx="38" />
      <path d={LETTER_D} fillRule="evenodd" transform="translate(16.8 20.1) scale(.414)" />
      <circle cx="31" cy="61" r="10" />
    </svg>
  );
}
