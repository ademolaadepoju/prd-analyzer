# PM Brief Translator

**A content design tool that translates PM feature briefs into structured content implications — before you write a single word.**

Built by a content designer, for content designers. Powered by Claude (Anthropic).

---

## The problem this solves

Product managers write in outcomes and features. Content designers have to decode those briefs into copy implications — manually, often late in the process, and usually after the wrong assumptions have already been baked into wireframes.

This tool does that decoding automatically. Upload a brief, get a structured analysis back in seconds.

---

## What it outputs

For every PM brief you upload, the tool returns five sections:

| Output | What it tells you |
|---|---|
| **New String Inventory** | Every UI surface that needs copy, with priority levels |
| **Existing String Conflicts** | Strings already in your product that this feature will break |
| **User Mental Model Gaps** | What the feature assumes users know — and what happens when they don't |
| **Content Risk Flags** | Legal, financial, irreversible action, and privacy alerts |
| **Questions to Ask the PM** | Specific questions to bring back before writing anything, and why the answer changes your copy |

---

## How it works

1. You paste in your Anthropic API key (it never leaves your browser)
2. You upload a PDF or Word doc (.docx) — a feature brief, PRD, Confluence export, anything
3. Claude reads the document and returns a structured JSON analysis
4. The app renders it as a readable, scannable report

The core logic lives in two files:
- `src/prompt.js` — the system prompt that instructs Claude. Edit this to tune the output for your product's voice, terminology, or risk categories.
- `src/App.jsx` — the React UI and API call logic

---

## The thinking behind it

Most AI writing tools operate *after* content decisions are made — they help you polish what already exists. This tool operates *before* — it changes what gets decided and who gets a seat at the table.

Content designers have been arguing for upstream involvement for years. This makes that argument structurally, not just rhetorically.

The five output categories map to the real questions a senior content designer asks when reading a brief:
- *What's new?* → String inventory
- *What's broken?* → Conflict flags
- *What does this assume?* → Mental model gaps
- *Where could this hurt someone?* → Risk flags
- *What do I need to know before I start?* → PM questions

---

## Getting started

### Prerequisites
- Node.js 18+
- An [Anthropic API key](https://console.anthropic.com/settings/keys)

### Run locally

```bash
# Clone the repo
git clone https://github.com/YOUR_USERNAME/pm-brief-translator.git
cd pm-brief-translator

# Install dependencies
npm install

# Start the dev server
npm run dev
```

Then open `http://localhost:5173` in your browser.

### Build for production

```bash
npm run build
```

The output goes to `/dist` — deploy it anywhere that serves static files (Vercel, Netlify, GitHub Pages).

### Deploy to Vercel (one click)

[![Deploy with Vercel](https://vercel.com/button)](https://vercel.com/new/clone?repository-url=https://github.com/YOUR_USERNAME/pm-brief-translator)

---

## Customising the prompt

The system prompt is in `src/prompt.js`. You can edit it to:

- Add your product's glossary so the tool recognises existing terminology
- Include your tone of voice principles so risk flags are calibrated to your brand
- Add domain-specific risk categories (e.g. healthcare compliance, financial regulation)
- Adjust the number of items returned per section

The prompt is intentionally kept in a separate file so it's easy to find, edit, and version-control independently of the UI.

---

## Tech stack

- [React](https://react.dev/) + [Vite](https://vitejs.dev/)
- [Mammoth.js](https://github.com/mwilliamson/mammoth.js) for Word document parsing
- [Anthropic API](https://docs.anthropic.com/) (Claude Sonnet) for analysis
- No backend — runs entirely in the browser

**Note on the API key:** The key is used directly in the browser to call the Anthropic API. It is never stored, logged, or sent anywhere other than `api.anthropic.com`. For a team/production deployment where you don't want to expose individual keys, wrap the API call in a lightweight backend route and store the key server-side.

---

## Project structure

```
pm-brief-translator/
├── src/
│   ├── App.jsx          # Main UI component
│   ├── prompt.js        # Claude system prompt (edit this to customise behaviour)
│   ├── main.jsx         # React entry point
│   └── index.css        # Base styles
├── index.html
├── vite.config.js
└── package.json
```

---

## Contributing

Pull requests welcome. If you use this in your content design workflow and have ideas for improving the output categories or prompt logic, open an issue — I'd like to hear how it's being used.

---

## License

MIT — use it, fork it, build on it.

---

*Built as part of an exploration into how AI agents can move content design upstream in the product process.*
