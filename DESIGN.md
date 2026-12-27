# Design

You are inside the circle. The logo is a ring of twelve court cards, so the hero puts the visitor in the middle of it and the rest of the page is made of the same deck.

## Colour
| Token | Value | Use |
| - | - | - |
| `--black` | `#101012` | Page ground, with a card-back lattice printed dark on dark |
| `--coal` | `#1a1a1d` | Alternate sections, with a linen texture |
| `--gold` | `#d3a94c` | Section headings, buttons, focus on fields. Always flat, never a gradient |
| `--white` | `#f4f1eb` | Subheadings, lead text, labels |
| `--silver`, `--silver-line` | `#a6abb2`, `#7b8088` | Dividers, field borders, hints |
| `--card` | `#f3efe8` | Playing cards only |

## Type
- Rozha One: headings. A fat face, like the maker's name on an old ace of spades.
- Sofia Sans: everything you read.
- Sofia Sans Extra Condensed: buttons, navigation and card indices, close to the K, Q and J on the cards.

## Pieces
- **Divider:** double silver line with one suit in the middle, between every two sections.
- **Card:** always a real card from the logo, or its back. Face down means waiting, face up means in.
- **Small sizes:** use the plain spade. The full ring turns to dots below about 100 px.

## Motion
The deal on load is the main moment. The ring turns with scroll, the noise clears down to twelve, and the card fills and turns over. All of it is off for people who ask for reduced motion.

## Keep out
Invented numbers or testimonials, gradient gold, stock photos of handshakes, a second accent colour.
