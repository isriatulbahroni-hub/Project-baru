import { Component, type ReactNode } from 'react'

type Props = { children: ReactNode; cadangan: ReactNode }
type State = { gagal: boolean }

/** Menangkap galat render 3D (misalnya WebGL tidak didukung) agar aplikasi tidak ikut mati. */
export default class BatasGalat extends Component<Props, State> {
  state: State = { gagal: false }

  static getDerivedStateFromError(): State {
    return { gagal: true }
  }

  render() {
    return this.state.gagal ? this.props.cadangan : this.props.children
  }
}
