# Contributing to LinkForge

Thanks for helping! LinkForge is zero-dependency Node.js (>= 20).

```bash
npm start        # run the app
npm test         # 41 tests, node:test
npm run lint     # syntax + secret scan
```

- English only in code, comments, commits and docs.
- Keep the zero-dependency rule: use Node built-ins only.
- New behavior needs a test in `test/`; UI changes need a screenshot check at
  phone and desktop widths, light and dark.
- Follow the design system in `public/styles.css` (8px grid, SVG icons,
  44px touch targets, 4.5:1 contrast).
- Small, focused pull requests with a clear description merge fastest.
