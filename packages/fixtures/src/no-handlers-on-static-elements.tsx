type Props = { onSelect: () => void }

export const Item = ({ onSelect }: Props) => (
  <h1 onMouseDown={onSelect}>Item</h1>
)
