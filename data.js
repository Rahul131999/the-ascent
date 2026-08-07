// ============================================================================
//  data.js  —  ALL of your portfolio content lives here.
//  Each "waypoint" becomes a station on the trail as you climb the mountain.
//  Edit freely — the trail, nav, and camera pacing adapt to what you define.
// ============================================================================

export const profile = {
  name: "Rahul Saharan",
  title: "Backend Lead",
  // A short trail-side tagline shown at the trailhead.
  tagline: "Scaling backends & distributed systems — one summit at a time.",
  location: "Gurgaon, India",
  email: "rahulsaharan13@gmail.com",
  socials: [
    { label: "GitHub", url: "https://github.com/Rahul131999" },
    { label: "LinkedIn", url: "https://www.linkedin.com/in/rahul-saharan/" },
    { label: "Email", url: "mailto:rahulsaharan13@gmail.com" },
  ],
};

// The stations along the trail, in order of ascent (base → summit).
// `kind` controls how the card renders:
//   intro | text | timeline | projects | skills | highlights | contact
export const waypoints = [
  {
    id: "trailhead",
    marker: "Trailhead",
    kind: "intro",
    // intro pulls from `profile`
  },

  {
    id: "basecamp",
    marker: "Base Camp",
    title: "About the climber",
    kind: "text",
    body:
      "I'm a Backend Lead who designs scalable backend systems with Node.js, " +
      "GraphQL, MongoDB, and distributed architectures. I lead an engineering " +
      "team while staying hands-on in backend development, system design, and " +
      "the architecture decisions that keep products fast under load.\n\n" +
      "I'm driven by building scalable SaaS products, high-performance APIs, " +
      "real-time systems, and AI-powered applications — with a strong focus on " +
      "asynchronous processing, distributed systems, and solid developer practices.",
  },

  {
    id: "the-climb",
    marker: "The Climb",
    title: "Experience",
    kind: "timeline",
    items: [
      {
        when: "Jan 2025 — Present",
        role: "Backend Lead",
        org: "Delightree",
        detail:
          "Leading a team of 5 while staying hands-on — scalable Node.js & GraphQL " +
          "services, RabbitMQ-based async pipelines for high-throughput workloads, " +
          "and MongoDB aggregation tuning that cut API latency by ~30%.",
      },
      {
        when: "Mar 2024 — Dec 2024",
        role: "Associate Backend Developer",
        org: "Vistaar Digital",
        detail:
          "Built secure real-time video streaming and scalable backend services for " +
          "Cipla's telemedicine products, tuned to hold up under high concurrent traffic.",
      },
      {
        when: "Jun 2023 — Mar 2024",
        role: "Full Stack Developer",
        org: "Code B Solutions",
        detail:
          "Built a real-time multiplayer Match-3 game — Redis-scaled Socket.IO, a " +
          "NestJS backend, and a React frontend, with MongoDB for persistence.",
      },
    ],
  },

  {
    id: "waypoints",
    marker: "Waypoints",
    title: "Projects",
    kind: "projects",
    items: [
      {
        name: "Async Processing Pipeline",
        blurb:
          "RabbitMQ-based asynchronous processing for high-throughput workloads, " +
          "plus MongoDB aggregation tuning that reduced API latency by ~30%.",
        tags: ["Node.js", "GraphQL", "RabbitMQ", "MongoDB"],
      },
      {
        name: "Telemedicine Video Streaming",
        url: "https://ciplamedflix.com",
        blurb:
          "Secure real-time video streaming for doctors, and a telemedicine platform " +
          "integrating Strapi CMS with an Ionic React frontend.",
        tags: ["Node.js", "Socket.IO", "Redis", "Strapi"],
      },
      {
        name: "Real-Time Multiplayer Match-3",
        blurb:
          "A multiplayer Match-3 game with Redis-scaled Socket.IO for real-time play, " +
          "built on a NestJS + React stack.",
        tags: ["NestJS", "React", "Redis", "Socket.IO"],
      },
      {
        name: "AI Hackathon Solution",
        blurb:
          "First-place, AI-powered solution built at an internal hackathon — my first " +
          "AI product, designed and shipped end to end.",
        tags: ["LangChain", "Agentic Workflows"],
      },
    ],
  },

  {
    id: "gear",
    marker: "Gear",
    title: "The kit I carry",
    kind: "skills",
    groups: [
      { label: "Languages", items: ["JavaScript", "TypeScript"] },
      { label: "Backend", items: ["Node.js", "Express.js", "NestJS", "GraphQL", "REST APIs"] },
      { label: "Databases", items: ["MongoDB", "SQL"] },
      { label: "Distributed Systems", items: ["RabbitMQ", "Redis", "Socket.IO"] },
      { label: "DevOps", items: ["Docker", "AWS", "Git", "CI/CD"] },
      { label: "AI", items: ["LangChain", "Agentic Workflows"] },
    ],
  },

  {
    id: "milestones",
    marker: "Milestones",
    title: "Milestones & education",
    kind: "highlights",
    items: [
      {
        title: "1st place · Internal AI Hackathon",
        detail:
          "Built a functional AI-powered solution among 10 participants — with no prior " +
          "AI product experience.",
      },
      {
        title: "Promoted to Team Lead in 3 months",
        detail:
          "Recognized for exceptional code quality, technical ownership, and leadership.",
      },
      {
        title: "MSc, Computer Science · University of Essex",
        detail: "Colchester, United Kingdom · 2022",
      },
      {
        title: "BE, Computer Science · Thapar University",
        detail: "Patiala, India · 2021",
      },
    ],
  },

  {
    id: "summit",
    marker: "The Summit",
    title: "Let's connect",
    kind: "contact",
    body:
      "You made it to the top. If the view was worth it, let's build something " +
      "that scales — real-time systems, high-performance APIs, or AI-powered products.",
  },
];
