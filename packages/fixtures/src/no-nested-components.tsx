import type { ReactNode } from "react"

type FrameProps = { renderItem: () => ReactNode }

const Frame = ({ renderItem }: FrameProps) => <div>{renderItem()}</div>

export const Outer = () => {
  const Inner = () => <p>inner</p>
  return <Frame renderItem={Inner} />
}
