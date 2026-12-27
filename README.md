# All India Chik Baraik Welfare Association

A static community website for the All India Chik Baraik Welfare Association,
based in New Delhi, India. The site introduces the association, its heritage,
community updates, events and contact information.

## Pages and sections

- Home and association introduction
- Community purpose and values
- Heritage
- Community updates
- Upcoming events
- Contact information

The current website is implemented as one page with anchor navigation:

- `index.html` contains the page structure and content.
- `styles.css` contains the visual design and responsive layouts.

## Run locally

No build step or package installation is required.

1. Open `index.html` directly in a browser, or
2. Start a local static server from the project directory:

   ```bash
   python -m http.server 8080
   ```

3. Visit `http://localhost:8080`.

## Technology

- HTML5
- CSS3
- Google Fonts
- No JavaScript framework or build tooling

## Project structure

```text
chikbaraik.org/
├── index.html
├── styles.css
└── README.md
```

## Customize content

Update page copy in `index.html`. Design tokens such as colors, fonts and the
main width are defined at the top of `styles.css` in the `:root` block.

The site currently includes placeholders for:

- Official email and phone details
- Social media links
- Association updates
- Heritage stories and photographs
- Upcoming event details

Replace placeholders with verified community information before publishing.

## Accessibility

The page includes:

- Semantic HTML landmarks
- A skip-to-content link
- Visible keyboard focus styles
- Descriptive alternative text for illustrative SVG content
- Reduced-motion support for smooth scrolling
