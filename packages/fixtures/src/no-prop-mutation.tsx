type Props = { name: string }

export function Title(props: Props) {
  props.name = "Ada"
  return <h1>{props.name}</h1>
}
