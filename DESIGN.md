# Design

An exclusive network, not a poker club. Equal points sit on a circle and link to each other. The links never touch the middle, so together they form an inner circle, and the visitor reads the page from inside it. Nobody has a higher place than anyone else.

## Colour
| Token | Value | Use |
| - | - | - |
| `--black` | `#101012` | The one background of the whole page |
| `--gold` | `#d3a94c` | Headings, buttons, points, a few links. Always flat, never a gradient |
| `--white` | `#f4f1eb` | Subheadings, lead text, labels |
| `--silver`, `--silver-line` | `#a6abb2`, `#7b8088` | Most links, dividers, field borders, hints |

## Type
- Marcellus: headings and the name. The gold name is in capitals, set in CSS. Clean and light, with the flared ends of engraved letters.
- Sofia Sans: everything you read.
- The motto is Marcellus in white, so that it doesn't look like a section title.
- Use curly apostrophes (’) in all visible text.

## Pieces
- **Network drawing:** 84 points, each linked to the 26th and 17th next to it. On phones 60 points. The inner circle grows with the text in it, so no line crosses a word. `site/main.js` draws the live one, `tools/build_network.py` the files.
- **Divider:** thin silver line with one gold point in the middle.
- **Texture:** only the network drawing, and never under text. "How the network works" stays completely plain.
- **You are the gold point** in the three steps: outside, on your way, connected.
- **Language switch:** EN and NL side by side in the top bar. Phones show only the other language.
- **Chat:** a small dark round button with a gold line, bottom right. It turns gold when open. It hides on small screens while someone fills in the form.
- **Logo:** in the top bar, large next to the motto, on the share image and on phone home screens. In a browser tab only its spade, because the cards are too small there. `tools/cut_logo.py` makes every size. Its red and green stay inside the logo.

## Motion
The links draw themselves on load, then one new connection lights up at a time. The noise clears down to twelve connected people as you scroll. All of it is still for people who ask for reduced motion.

## Keep out
Playing cards and suits outside the logo, casino words (table, seat, house rules, dealt). Ranks. Invented numbers or testimonials. Gradient gold. A second accent colour.
