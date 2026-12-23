import { useEffect, useState } from 'react'

const read = () => location.hash.replace(/^#\/?/, '')

export function useRoute(): string {
  const [route, setRoute] = useState(read)
  useEffect(() => {
    const on = () => { setRoute(read()); window.scrollTo(0, 0) }
    addEventListener('hashchange', on)
    return () => removeEventListener('hashchange', on)
  }, [])
  return route
}
