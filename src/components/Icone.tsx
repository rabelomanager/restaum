/** Ícone do Material Symbols Rounded (Material Design 3). */
export function Icone({
  nome,
  cheio = false,
  tamanho = 24,
  className = "",
}: {
  nome: string;
  cheio?: boolean;
  tamanho?: number;
  className?: string;
}) {
  return (
    <span aria-hidden className={`icone ${cheio ? "icone-cheio" : ""} ${className}`} style={{ fontSize: tamanho }}>
      {nome}
    </span>
  );
}
