type Props = { count: number }

export const Cart = ({ count }: Props) => (
  <div>{count && <p>Items in cart</p>}</div>
)
