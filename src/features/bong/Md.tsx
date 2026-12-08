import { Fragment, type ReactNode } from 'react'

/** Hiển thị chữ của Bông: **in đậm**, gạch đầu dòng, xuống dòng. Bỏ khối ```json. */
export function stripJson(text: string) {
  return text.replace(/```(?:json)?[\s\S]*?```/g, '').trim()
}

function inline(s: string): ReactNode[] {
  return s.split(/(\*\*[^*]+\*\*)/g).map((part, i) =>
    part.startsWith('**') && part.endsWith('**') ? <b key={i}>{part.slice(2, -2)}</b> : <Fragment key={i}>{part.replace(/\*/g, '')}</Fragment>,
  )
}

export default function Md({ text }: { text: string }) {
  const lines = stripJson(text).split('\n')
  const out: ReactNode[] = []
  let list: string[] = []
  const flush = () => {
    if (list.length)
      out.push(
        <ul key={out.length} className="my-1 grid list-disc gap-1 pl-5">
          {list.map((l, i) => (
            <li key={i}>{inline(l)}</li>
          ))}
        </ul>,
      )
    list = []
  }
  for (const raw of lines) {
    const l = raw.trim()
    const m = l.match(/^(?:[-*•]|\d+[.)])\s+(.*)/)
    if (m) {
      list.push(m[1])
      continue
    }
    flush()
    if (!l) continue
    const h = l.match(/^#+\s*(.*)/)
    out.push(
      <p key={out.length} className={h ? 'mt-1 font-extrabold' : ''}>
        {inline(h ? h[1] : l)}
      </p>,
    )
  }
  flush()
  return <div className="grid gap-1.5">{out}</div>
}
