/* eslint-disable react/prop-types */
import { lazy, Suspense, useState } from 'react';
import { about, experience, profile, projects, skills } from '../data/portfolio';
import ProjectScene from '../components/ProjectScene';
import { useHomeMotion } from '../hooks/useHomeMotion';
import '../styles/home-motion.css';

const HeroPlayground = lazy(() => import('../components/HeroPlayground'));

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

function Marquee({ items, reverse }) {
  return <div className={`marquee${reverse ? ' is-reverse' : ''}`} data-loop aria-hidden="true">
    <div className="marquee-track">{[0, 1].map((copy) => <div className="marquee-group" key={copy}>{items.map((item) => <span key={item}>{item}<i /></span>)}</div>)}</div>
  </div>;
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

function Hero() {
  const [ready, setReady] = useState(false);
  return <section className="hero wrap" id="home">
    <div className="hero-copy">
      <p className="eyebrow hero-eyebrow"><span className="status-dot" /> CURRENTLY BUILDING AT PLANYS</p>
      <h1 className="hero-title">
        <span className="hero-line"><Words text="Building digital" /></span>
        <span className="hero-line"><Words text="things with" /></span>
        <span className="hero-line"><Words text="purpose." accent={['purpose.']} /><svg className="hero-underline" viewBox="0 0 400 20" preserveAspectRatio="none" aria-hidden="true"><path pathLength="1" d="M4 13C90 4 210 3 396 10" /></svg></span>
      </h1>
      <p className="hero-description">I&apos;m {profile.name}, a full-stack engineer turning thoughtful ideas into dependable products and delightful experiences.</p>
      <div className="hero-actions">
        <a className="button button-dark" href="#projects" data-magnetic>Explore my work <span>↘</span></a>
        <a className="text-link" href={`mailto:${profile.email}`}>Get in touch <span>↗</span></a>
      </div>
      <div className="hero-meta"><span>{profile.location.toUpperCase()}</span><span>{profile.tagline.toUpperCase()}</span></div>
    </div>
    <div className={`hero-art${ready ? ' is-ready' : ''}`}>
      <div className="art-disc" aria-hidden="true"><span>IM</span></div>
      <Suspense fallback={null}><HeroPlayground onReady={() => setReady(true)} /></Suspense>
    </div>
  </section>;
}

function DriveTeaser() {
  return <section className="drive-teaser" data-loop>
    <a className="wrap teaser-inner" href="/drive">
      <div className="teaser-copy reveal"><p className="eyebrow">THE SCENIC ROUTE</p><h2>Take my portfolio for a drive<span>.</span></h2><p>Pick a car, cruise a living 3D world and find my work along the road.</p><span className="button button-dark">Start driving <span>↗</span></span></div>
    </a>
    <div className="teaser-scene" aria-hidden="true">
      <div className="teaser-stars" /><div className="teaser-sun" /><div className="teaser-hills" />
      <div className="teaser-ground"><div className="teaser-grid" /><div className="teaser-road"><i /></div></div>
      <svg className="teaser-car" viewBox="0 0 220 130"><ellipse cx="110" cy="118" rx="98" ry="9" className="car-shade" /><path className="car-body" d="M30 104V76q0-10 12-13l12-3 18-30q5-8 15-8h46q10 0 15 8l18 30 12 3q12 3 12 13v28z" /><path className="car-glass" d="m64 60 15-25q3-5 9-5h44q6 0 9 5l15 25z" /><path className="car-line" d="M36 90h148" /><rect className="car-tail" x="36" y="72" width="34" height="9" rx="4" /><rect className="car-tail" x="150" y="72" width="34" height="9" rx="4" /><rect className="car-tyre" x="36" y="102" width="28" height="17" rx="5" /><rect className="car-tyre" x="156" y="102" width="28" height="17" rx="5" /></svg>
    </div>
  </section>;
}

function Home() {
  const [active, setActive] = useState('');
  useHomeMotion(setActive);

  return <main className="home">
    <div className="cursor-glow" aria-hidden="true" />
    <Topbar active={active} />
    <Hero />
    <Marquee items={tools} />

    <section className="intro section-pad" id="about"><div className="wrap intro-grid">
      <p className="eyebrow reveal">A LITTLE INTRODUCTION</p>
      <div>
        <h2 data-scrub><Words className="scrub-words" text="Good work lives at the intersection of curiosity and craft." accent={['curiosity']} /></h2>
        {about.map((item) => <p className="body-copy reveal" key={item}>{item}</p>)}
        <dl className="stats">{stats.map((item, i) => <div className={`reveal reveal-delay-${i}`} key={item.label}><dt>{item.label}</dt><dd><span data-count={item.value}>{item.value}</span>{item.suffix}</dd></div>)}</dl>
        <div className="social-links reveal">{links.map(([label, url]) => <a key={label} href={url} target="_blank" rel="noreferrer">{label} ↗</a>)}</div>
      </div>
    </div></section>

    <section className="experience section-pad" id="experience"><div className="wrap">
      <div className="section-heading reveal"><p className="eyebrow">THE PATH SO FAR</p><h2>Experience<span>.</span></h2><p className="section-aside">A few chapters in building useful things with good people.</p></div>
      <div className="timeline" data-scrub><div className="timeline-rail" aria-hidden="true"><i /></div>
        {experience.map((item, i) => <article className={`timeline-row reveal reveal-delay-${i % 3}`} key={item.id}><div className="timeline-date">{item.duration}</div><div className="timeline-content"><h3>{item.role}</h3><p className="company">{item.company}</p><p>{item.contribution}</p></div></article>)}
      </div>
    </div></section>

    <section className="projects section-pad" id="projects"><div className="wrap">
      <div className="section-heading reveal"><p className="eyebrow">SELECTED PROJECTS</p><h2>Things I&apos;ve made<span>.</span></h2><p className="section-aside">A selection of ideas brought to life with code.</p></div>
      <div className="project-grid">{projects.map((project, i) => <div className={`reveal reveal-delay-${i % 2}`} key={project.id}>
        <a className={`project-card project-${i % 4}`} href={project.link || '#contact'} target={project.link ? '_blank' : undefined} rel="noreferrer" data-tilt data-loop>
          <div className="project-visual"><ProjectScene id={project.id} /><i className="project-sheen" /><span className="project-open" aria-hidden="true">↗</span></div>
          <div className="project-info"><h3>{project.title}</h3><p>{project.tech}</p></div>
        </a>
      </div>)}</div>
    </div></section>

    <DriveTeaser />

    <section className="stack section-pad"><div className="wrap stack-layout">
      <div className="reveal"><p className="eyebrow">TOOLS OF THE TRADE</p><h2>My tech<br />toolkit<span>.</span></h2></div>
      <div className="stack-list">{skills.map((group) => <div className="stack-row reveal" key={group.id}><h3>{group.category}</h3><ul>{group.skills.split(', ').map((skill, i) => <li style={{ '--i': i }} key={skill}>{skill}</li>)}</ul></div>)}</div>
    </div></section>

    <section className="contact section-pad" id="contact" data-loop>
      <div className="contact-rings" aria-hidden="true"><i /><i /><i /><i /></div>
      <div className="wrap contact-inner">
        <p className="eyebrow reveal">HAVE A GOOD ONE IN MIND?</p>
        <h2 className="reveal"><Words className="rise-words" text="Let's make something matter." accent={['matter.']} /></h2>
        <a className="contact-link" href={`mailto:${profile.email}`} data-magnetic>{profile.email} <span>↗</span></a>
        <div className="contact-foot"><span>CURRENTLY BUILDING AT PLANYS</span><span>{profile.location.toUpperCase()} | WORKING WORLDWIDE</span></div>
      </div>
    </section>
    <footer className="footer"><a className="wordmark" href="#home">IM<span>.</span></a><span>Designed & built with intention.</span><a href={profile.resume} target="_blank" rel="noreferrer">VIEW RESUME ↗</a><span>(c) {new Date().getFullYear()} {profile.name.toUpperCase()}</span></footer>
  </main>;
}

export default Home;
