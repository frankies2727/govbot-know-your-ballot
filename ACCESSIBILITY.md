# Accessibility

Know Your Ballot exists so that every voter can understand their whole ballot before they vote. That includes voters who use a screen reader, a keyboard, zoom, voice control or reduced motion, and voters on an old phone or a slow connection.

## Our goal

We aim to meet [WCAG 2.2](https://www.w3.org/TR/WCAG22/) Level AA. That is a target, not a claim: no formal accessibility audit has been done, so we don't say the site conforms.

## What the site does today

- **Keyboard:** every page starts with a "Skip to content" link, and the search lists results you can move through with the arrow keys and open with Enter.
- **Motion:** the home page's animation has a pause button, and animations stop or settle into a still picture when your device asks for reduced motion.
- **Themes:** there are light and dark themes; text is meant to read at full contrast in both, never dimmed.
- **Phones:** every page is built to work at phone width without sideways scrolling.
- **Plain text, plain language:** candidates' facts, quotes and sources are written as text, never as pictures of text.
- **Privacy:** there are no accounts, no tracking and no pop-ups to dismiss.

## Supported environments

| What | How we check it |
|---|---|
| Chrome and Edge (Chromium), on phone and desktop screen sizes | Automated browser checks on every change, in both themes |
| Reduced motion | Checked when an animation changes |
| Firefox and Safari | Expected to work; not tested on every change |
| Screen readers (VoiceOver, NVDA, TalkBack, JAWS) | **Not yet tested regularly.** Reports from screen-reader users are especially welcome. |

## Known limitations

- **District maps are visual.** To find your races without the map, enter your address, or use "Browse every race" to see every contest as a list.
- **The "Download my ballot" PDF isn't tagged for screen readers.** Your picks are also on the page itself, which a screen reader can read.
- **Linked documents aren't ours.** Candidate lists, election authorities' PDFs and candidates' own websites belong to others, and some aren't accessible. Where we can, the same information is written on our page with a link to its source.

## Report a barrier

If something on the site gets in your way, please tell us. You don't need to tell us anything about yourself or your disability, and you don't need to send a screenshot.

- **Email:** [chn.govbot@gmail.com](mailto:chn.govbot@gmail.com)
- **GitHub:** open an issue with the [Accessibility barrier](https://github.com/frankies2727/govbot-know-your-ballot/issues/new?template=accessibility.md) template.

It helps to say which page you were on and what you were trying to do.

## How we respond

- We aim to reply within a week.
- Each report becomes an issue labelled `accessibility`, so the work can be followed in public. Anything identifying you stays out of it.
- Barriers that stop someone reading their ballot, finding their races or using the search come first.
- We tell you when it's fixed, or why it can't be fixed yet and what to do meanwhile.

## For contributors, people and coding agents alike

Before calling a change done, check that it:

- works with the keyboard alone, with a visible focus outline;
- gives every control and image a name a screen reader can read (an image that only repeats the text beside it gets empty alt text);
- keeps text at 4.5:1 contrast or better in both themes, and never shows information by colour alone;
- respects reduced motion, and gives anything that moves for more than five seconds a way to pause it;
- works at phone width without sideways scrolling.

These are part of question 3, "What regressions could it introduce?", in [CLAUDE.md](CLAUDE.md) and [CONTRIBUTING.md](CONTRIBUTING.md).

## Who keeps this current

The Know Your Ballot maintainers. We review this statement when we add a guide, and at least once a year.

Last reviewed: November 29, 2026.

Suggestions for this statement are welcome at the same email address.
