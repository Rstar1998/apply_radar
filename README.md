# 📡 ApplyRadar — Gmail Workspace Add-on

A Gmail sidebar add-on powered by Gemini AI that instantly analyzes job emails and lets you create Google Tasks with one click.

## What It Looks Like

When you open any email in Gmail, the sidebar shows:
- 🤖 **Gemini AI classification** (Assessment / Interview / HR Outreach / etc.)
- 🏢 Company name + role extracted automatically
- ⏰ Deadline detected and displayed with countdown
- ✅ **One-click: Create Google Task** (with due date)

---

## Deployment (5 steps)

### Step 1 — Create Apps Script Project

1. Go to [script.google.com](https://script.google.com)
2. Click **+ New project**
3. Name it: `ApplyRadar`

### Step 2 — Copy the Files

In the Apps Script editor, for each file:

| File | What to do |
|---|---|
| `appsscript.json` | Click **Project Settings → Show appsscript.json** and replace with the contents |
| `Code.gs` | Paste into the default `Code.gs` file |
| `Classifier.gs` | Click **+** → New script file → name it `Classifier` → paste contents |
| `Cards.gs` | Click **+** → New script file → name it `Cards` → paste contents |

### Step 3 — Add API Key (Script Properties)

1. In Apps Script: **Project Settings → Script Properties**
2. Add this property:

| Property | Value |
|---|---|
| `GEMINI_API_KEY` | From [aistudio.google.com](https://aistudio.google.com/app/apikey) |

### Step 4 — Enable Google Tasks API

1. In Apps Script: **Services → + Add a service**
2. Search for **Tasks API** → Add

### Step 5 — Deploy & Install

1. Click **Deploy → Test deployments** (for development)
2. Or **Deploy → New deployment** → Type: **Add-on**
3. Visit [Gmail](https://mail.google.com) → open any email
4. Click the puzzle piece icon (⚙️) in the sidebar → find **ApplyRadar**
5. Authorize the requested permissions

---

## Permissions Required

| Permission | Why |
|---|---|
| `gmail.addons.current.message.readonly` | Read the open email |
| `tasks` | Create Google Tasks |
| External URL fetch | Call Gemini API |

---

## File Structure

```
gmail-addon/
├── appsscript.json   ← Add-on manifest + Gmail trigger config
├── Code.gs           ← Main trigger + action handlers
├── Classifier.gs     ← Gemini 1.5 Flash REST API call
└── Cards.gs          ← Sidebar card UI builder
```

---

## How It Works

```
User opens email in Gmail
        ↓
onGmailMessage() fires automatically
        ↓
Classifier.gs → Gemini 1.5 Flash REST API
        ↓
Cards.gs → builds sidebar with result
        ↓
User clicks "Create Task" → Google Tasks API
```
