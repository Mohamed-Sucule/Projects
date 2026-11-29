/* ───────────────────────────────────────────────────────────────────────────
   briefings.js — what each tool is, in words anyone can follow.

   A tool that shows something hard to picture carries a briefing: one
   sentence, then what is on screen, then why anyone cares, then how it works
   underneath. A clever visualisation of a subject you have never heard of is
   just a prettier kind of confusing.

   They live in one file rather than in each page, so an explanation has one
   copy that cannot drift from another.

   House rules for writing them, which took a couple of attempts to get right:
     - no jargon in the first sentence, ever
     - say what it is FOR before saying how it works
     - name the limits honestly; every one of these is a model, not the thing
   ─────────────────────────────────────────────────────────────────────────── */

export const BRIEFINGS = {
  /* ─────────────────────────────────────────────────────────────────────── */
  'oklch-studio': {
    key: 'oklch-studio',
    title: 'OKLCH Studio',
    href: 'projects/oklch-studio/index.html',
    colour: '#f472b6',
    tagline: 'Building a colour palette that survives contact with an accessibility checker.',
    plain: `Picking colours for a product sounds like a matter of taste, and mostly is not.
            The maths computers have used for colour since the 1990s does not match how eyes
            work, which is why palettes look uneven and why text sometimes fails a
            readability check for no obvious reason. This builds palettes in newer maths that
            does match, and audits every combination as you go.`,
    sections: [
      {
        h: 'In one sentence',
        p: 'A tool for building a set of colours that look evenly spaced to a human, and checking that text on them is actually readable.',
      },
      {
        h: 'What you are looking at',
        p: [
          'A grid of swatches: each row is one colour family, running from very light to very dark. Below, every pairing of text colour and background colour is scored for readability, with the failures called out.',
          'Change a hue or a vividness and the whole grid rebuilds, re-audited.',
        ],
      },
      {
        h: 'Why this matters',
        p: [
          'The usual way of describing colour to a computer is three numbers for red, green and blue. Those numbers do not correspond to what you see: pure yellow and pure blue are the same "brightness" arithmetically and wildly different to an eye. Build a palette that way and it comes out lumpy, with some steps invisible and others jarring.',
          'It also matters legally. Public sector services in the UK and EU are required to meet a contrast standard, and "it looked fine to me" is not a defence. Roughly one in twelve men has some form of colour vision deficiency.',
        ],
      },
      {
        h: 'How it works',
        p: [
          'Colours are generated in OKLCH, a way of describing colour built to match human perception — a step in lightness looks like a step in lightness. Screens cannot display everything that space can describe, so anything out of reach is pulled back to the nearest displayable colour by narrowing in on the boundary, and the tool reports how much vividness that cost rather than silently clipping.',
          'Contrast is then scored two ways: the official WCAG ratio that audits are run against, and APCA, a newer measure that handles dark backgrounds far better. They disagree, sometimes sharply, and both are shown because pretending there is one right answer here would be a lie.',
        ],
      },
    ],
  },
};

/** In the order they should be presented. */
export const BRIEFING_ORDER = ['oklch-studio'];
