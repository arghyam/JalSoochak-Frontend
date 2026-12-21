import { Component, type ReactNode } from 'react'
import { DefaultErrorFallback } from './default-error-fallback'

interface Props {
  children: ReactNode
  fallback?: ReactNode
  /** A change clears a caught error and re-renders the children, e.g. the route pathname. */
  resetKey?: unknown
}

interface State {
  hasError: boolean
}

export class ErrorBoundary extends Component<Props, State> {
  constructor(props: Props) {
    super(props)
    this.state = { hasError: false }
  }

  static getDerivedStateFromError(): State {
    return { hasError: true }
  }

  componentDidCatch(error: Error, errorInfo: unknown) {
    console.error('Error caught by boundary:', error, errorInfo)
  }

  componentDidUpdate(prevProps: Props, prevState: State) {
    // prevState guards against resetting an error caught in the same update that changed the key.
    if (prevState.hasError && !Object.is(prevProps.resetKey, this.props.resetKey)) {
      this.setState({ hasError: false })
    }
  }

  render() {
    if (this.state.hasError) {
      return this.props.fallback || <DefaultErrorFallback />
    }

    return this.props.children
  }
}
