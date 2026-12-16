import { useEffect, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import { ArrowUp, ArrowUpRight, BriefcaseBusiness, Code2, Github, Linkedin, Mail, MessageSquarePlus, PanelsTopLeft } from "lucide-react";
import "@fontsource-variable/bricolage-grotesque";
import "@fontsource-variable/dm-sans";
import portrait from "../portrait.png";
import "./style.css";

type Turn = {
  question: string;
  text: string;
  projects?: string[];
  topic?: string;
  repo?: string;
  source?: "local" | "gemini" | "contact" | "profile";
};
const starters = [
  { icon: Code2, label: "What’s your tech stack?" },
  { icon: PanelsTopLeft, label: "Show me your projects" },
  { icon: BriefcaseBusiness, label: "Tell me about your experience" },
  { icon: Mail, label: "Can I hire you?" }
];
const github = "https://github.com/shudhanshu002";
const email = "mailto:sudhanshu6073@gmail.com";
const storage = "ask-shudhanshu-v1";
const apiBase = (import.meta.env.VITE_API_BASE_URL ?? "").replace(/\/+$/, "");

function history(): Turn[] {
  try {
    const data = JSON.parse(sessionStorage.getItem(storage) || "[]");
    if (!Array.isArray(data)) return [];
    return data.filter(turn =>
      typeof turn?.question === "string" && turn.question.length <= 800 &&
      typeof turn.text === "string" &&
      (turn.topic === undefined || typeof turn.topic === "string") &&
      (turn.repo === undefined || typeof turn.repo === "string") &&
      (turn.projects === undefined || (Array.isArray(turn.projects) &&
        turn.projects.every((name: unknown) => typeof name === "string")))
    ).slice(-40);
  } catch {
    return [];
  }
}

function App() {
  const [turns, update] = useState(history);
  const [draft, setDraft] = useState("");
  const [waiting, setWaiting] = useState("");
  const [partial, setPartial] = useState("");
  const [error, setError] = useState("");
  const log = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (log.current) log.current.scrollTop = log.current.scrollHeight;
    try {
      sessionStorage.setItem(storage, JSON.stringify(turns));
    } catch {
      // The current conversation remains available in memory.
    }
  }, [turns, waiting]);

  useEffect(() => {
    if (partial && log.current) log.current.scrollTop = log.current.scrollHeight;
  }, [partial]);

  async function ask(value: string) {
    const question = value.trim();
    if (waiting || !question) return;
    setWaiting(question);
    setDraft("");
    setError("");
    try {
      const response = await fetch(`${apiBase}/api/chat`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Accept: "application/x-ndjson" },
        body: JSON.stringify({
          question,
          topic: turns.at(-1)?.topic,
          projects: turns.at(-1)?.projects,
          previous: turns.slice(-3).filter(turn => turn.source === "gemini").map(turn => turn.question),
        }),
        signal: AbortSignal.timeout(35000),
      });
      if (!response.ok) throw Error(response.status === 429 ? "Please wait a minute before asking again." : "");
      if (!response.body) throw Error();
      const reader = response.body.pipeThrough(new TextDecoderStream()).getReader();
      let pending = "";
      while (true) {
        const { done, value } = await reader.read();
        if (done) throw Error();
        const lines = (pending + value).split("\n");
        pending = lines.pop() ?? "";
        for (const line of lines) {
          const event = JSON.parse(line);
          if (event.done && typeof event.text === "string" && event.text.trim()) {
            update([...turns, { question, ...event }].slice(-40));
            return;
          }
          if (typeof event.delta === "string") setPartial(current => current + event.delta);
        }
      }
    } catch (failure) {
      setDraft(question);
      setError(failure instanceof Error && failure.message.startsWith("Please") ? failure.message : "Couldn’t get a reply. Try again or email me.");
    } finally {
      setWaiting("");
      setPartial("");
    }
  }

  return <main>
    <aside>
      <img src={portrait} alt="Shudhanshu Singh" />
      <h2>Shudhanshu Singh</h2>
      <p>Web developer, UI/UX designer<br />and AI enthusiast.</p>
      <nav>
        <a href={github}><Github />GitHub</a>
        <a href="https://www.linkedin.com/in/shudhanshu-singh-766sn/"><Linkedin />LinkedIn</a>
        <a href={email}><Mail />Email me</a>
      </nav>
    </aside>
    <section>
      <header><strong>AI portfolio assistant</strong>
        <button disabled={!!waiting} onClick={() => {update([]); setDraft(""); setError("");}}><MessageSquarePlus />New chat</button>
      </header>
      <div className="log" ref={log} role="log" aria-label="Conversation">
        {!turns.length && !waiting && <div className="intro">
          <h1>Ask <em>Shudhanshu.</em></h1>
          <p>I’m Shudhanshu’s digital assistant. Ask me about his work, skills or how to get in touch.</p>
          <div className="suggestions">{starters.map(({icon: Icon,label}) =>
            <button key={label} onClick={() => ask(label)}><Icon />{label}<ArrowUpRight /></button>)}</div>
        </div>}
        {turns.map((turn, i) => <article key={i}>
          <p className="question">{turn.question}</p>
          <p className="answer">{turn.text}</p>
          {turn.source === "local" && <small>Gemini unavailable · Answer from local profile</small>}
          {(turn.source === "contact" || turn.source === "profile") && <a href={email}><Mail />Email Shudhanshu</a>}
          {turn.projects?.map(name => <button className="chip" disabled={!!waiting} key={name} onClick={() => ask(name)}>{name}</button>)}
          {turn.repo && <a href={github + "/" + turn.repo}>View on GitHub <ArrowUpRight /></a>}
        </article>)}
        {waiting && <><p className="question">{waiting}</p><p className="answer">{partial || "Thinking…"}</p></>}
      </div>
      {error && <p role="alert">{error}</p>}
      <form onSubmit={event => {event.preventDefault(); void ask(draft);}}>
        <input aria-label="Your question" placeholder="Ask about my work…" value={draft} maxLength={800} readOnly={!!waiting} onChange={event => setDraft(event.target.value)} />
        <button aria-label="Send question" disabled={!!waiting || !draft.trim()}><ArrowUp /></button>
      </form>
      <footer>Gemini uses recent questions for context. <a href={email}>Contact me directly</a></footer>
    </section>
  </main>;
}

createRoot(document.getElementById("root")!).render(<App />);
