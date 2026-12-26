/* eslint-disable react/prop-types */
import { lazy, Suspense, useState } from 'react';
import { about, experience, profile, projects, skills } from '../data/portfolio';
import ProjectScene from '../components/ProjectScene';
import { useHomeMotion } from '../hooks/useHomeMotion';
import '../styles/home-motion.css';

const HomeWorld = lazy(() => import('../components/HomeWorld'));

const links = [
  ['GitHub', profile.github],
  ['LinkedIn', profile.linkedin],
  ['LeetCode', profile.leetcode],
];
const sections = [['about', 'About'], ['experience', 'Experience'], ['projects', 'Work'], ['contact', 'Contact']];
const tools = skills.slice(0, 3).flatMap((group) => group.skills.split(', '));
const stats = [
  { value: 5, suffix: '', label: 'Years building for the web' },
  { value: 25, suffix: '+', label: 'Projects delivered' },
  { value: tools.length, suffix: '', label: 'Languages, tools and databases' },
];

// Words are split for animation; assistive technology reads the full sentence once.
function Words({ text, accent, className }) {
  const words = text.split(' ');
  return <><span className="visually-hidden">{text}</span><span className={className} style={{ '--n': words.length }} aria-hidden="true">
    {words.map((word, i) => <span className="word" style={{ '--i': i }} key={`${word}-${i}`}><span className={accent?.includes(word) ? 'word-in is-accent' : 'word-in'}>{word}</span>{' '}</span>)}
  </span></>;
}

function Topbar({ active }) {
  return <header className="topbar">
    <a className="wordmark" href="#home">IM<span>.</span></a>
    <nav aria-label="Main navigation">
      {sections.map(([id, label]) => <a key={id} href={`#${id}`} aria-current={active === id ? 'true' : undefined}>{label}</a>)}
      <a className="nav-drive" href="/drive">Drive the 3D world</a>
    </nav>
    <a className="nav-cta" href={`mailto:${profile.email}`}>Let&apos;s talk <span>↗</span></a>
    <i className="scroll-progress" aria-hidden="true" />
  </header>;
}

// One stop on the journey. The empty slot is where the 3D camera places that stop's island.
function Stage({ name, id, side = 'right', className = '', children, fallback }) {
  return <section className={`stage island-${side} ${className}`} id={id} data-stage={name}>
    <div className="world-slot" aria-hidden="true">{fallback}</div>
    <div className="copy">{children}</div>
  </section>;
}

function Home() {
  const [active, setActive] = useState('');
  const [world, setWorld] = useState('loading');
  useHomeMotion(setActive);

  return <main className={`home world-${world}`}>
    <Suspense fallback={null}><HomeWorld onStatus={setWorld} /></Suspense>
    <Topbar active={active} />

    <Stage name="home" id="home" className="opening" fallback={<div className="fallback-mark">IM</div>}>
      <p className="eyebrow"><span className="status-dot" /> CURRENTLY BUILDING AT PLANYS</p>
      <h1 className="display">
        <span className="line"><Words text="Building digital" /></span>
        <span className="line"><Words text="things with" /></span>
        <span className="line"><Words text="purpose." accent={['purpose.']} /><svg className="underline" viewBox="0 0 400 20" preserveAspectRatio="none" aria-hidden="true"><path pathLength="1" d="M4 13C90 4 210 3 396 10" /></svg></span>
      </h1>
      <p className="lead">I&apos;m {profile.name}, a full-stack engineer turning thoughtful ideas into dependable products and delightful experiences.</p>
      <div className="actions">
        <a className="button button-dark" href="#projects" data-magnetic>Explore my work <span>↘</span></a>
        <a className="text-link" href={`mailto:${profile.email}`}>Get in touch <span>↗</span></a>
      </div>
      <p className="place">{profile.location} <i aria-hidden="true" /> {profile.tagline}</p>
    </Stage>

    <Stage name="about" id="about" side="left">
      <p className="eyebrow reveal">A LITTLE INTRODUCTION</p>
      <h2 className="display is-medium" data-scrub><Words className="scrub-words" text="Good work lives at the intersection of curiosity and craft." accent={['curiosity']} /></h2>
      {about.map((item) => <p className="body reveal" key={item}>{item}</p>)}
      <dl className="stats">{stats.map((item, i) => <div className={`reveal reveal-delay-${i}`} key={item.label}><dt>{item.label}</dt><dd><span data-count={item.value}>{item.value}</span>{item.suffix}</dd></div>)}</dl>
      <div className="links reveal">{links.map(([label, url]) => <a key={label} href={url} target="_blank" rel="noreferrer">{label} ↗</a>)}</div>
    </Stage>

    <Stage name="experience" id="experience">
      <p className="eyebrow reveal">THE PATH SO FAR</p>
      <h2 className="display is-medium reveal">Experience<span>.</span></h2>
      <div className="career" data-scrub><div className="career-rail" aria-hidden="true"><i /></div>
        {experience.map((item) => <article className="reveal" key={item.id}><p className="when">{item.duration}</p><h3>{item.role}</h3><p className="company">{item.company}</p><p className="body">{item.contribution}</p></article>)}
      </div>
    </Stage>

    <section id="projects" className="work" aria-labelledby="work-title">
      <h2 className="visually-hidden" id="work-title">Things I&apos;ve made</h2>
      {projects.map((project, i) => <article className={`stage island-${i % 2 ? 'right' : 'left'} is-project`} data-stage={project.id} key={project.id}>
        <div className="world-slot" aria-hidden="true">{world === 'unavailable' && <ProjectScene id={project.id} />}</div>
        <div className="copy">
          <p className="eyebrow reveal">PROJECT {i + 1} OF {projects.length}</p>
          <h3 className="display is-medium reveal">{project.title}</h3>
          <p className="tech reveal">{project.tech}</p>
          <a className="button button-ghost reveal" href={project.link || '#contact'} target={project.link ? '_blank' : undefined} rel="noreferrer">Open project<span className="visually-hidden">: {project.title}</span> <span>↗</span></a>
        </div>
      </article>)}
    </section>

    <Stage name="drive" className="is-drive">
      <p className="eyebrow reveal">THE SCENIC ROUTE</p>
      <h2 className="display is-medium reveal">Take my portfolio for a drive<span>.</span></h2>
      <p className="lead reveal">Pick a car, cruise a living 3D world and find my work along the road.</p>
      <a className="button button-dark reveal" href="/drive">Start driving <span>↗</span></a>
    </Stage>

    <Stage name="toolkit" side="left">
      <p className="eyebrow reveal">TOOLS OF THE TRADE</p>
      <h2 className="display is-medium reveal">My tech toolkit<span>.</span></h2>
      <div className="tools">{skills.map((group) => <div className="tool-row reveal" key={group.id}><h3>{group.category}</h3><ul>{group.skills.split(', ').map((skill, i) => <li style={{ '--i': i }} key={skill}>{skill}</li>)}</ul></div>)}</div>
    </Stage>

    <Stage name="contact" id="contact" className="closing">
      <p className="eyebrow reveal">HAVE A GOOD ONE IN MIND?</p>
      <h2 className="display reveal"><Words className="rise-words" text="Let's make something matter." accent={['matter.']} /></h2>
      <a className="button button-dark mail" href={`mailto:${profile.email}`} data-magnetic>{profile.email} <span>↗</span></a>
      <p className="place">{profile.location} <i aria-hidden="true" /> Working worldwide</p>
    </Stage>
    <footer className="footer"><a className="wordmark" href="#home">IM<span>.</span></a><span>Designed & built with intention.</span><a href={profile.resume} target="_blank" rel="noreferrer">VIEW RESUME ↗</a><span>(c) {new Date().getFullYear()} {profile.name.toUpperCase()}</span></footer>
  </main>;
}

export default Home;
