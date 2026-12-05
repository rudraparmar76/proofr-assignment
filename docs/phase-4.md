# Phase 4 release record

Verified locally on 6 December 2026 using catalog revision `78f5068`. The review workflow uses the private runtime store. An Undo can remove a newly saved card while it is still untouched. Once a student changes the card or drafts an email, its history takes precedence.

The production Chromium walkthrough compared three matches at desktop width, skipped a match by keyboard, swiped left and right at mobile width, undid both decisions, opened a saved pair, inspected the Gemini preview, edited a local draft and captured one test message. Captures and test candidates lived in an isolated temporary workspace.

Fourteen Node tests passed. The Gemini tests exercised the REST request format with a simulated response, the consent and evidence checks, reuse for the same inputs, project switching during generation, malformed citations, invented claims and quota failure. The app stores successful composition token counts and latency with the private cache. A valid API key is needed to measure real provider usage. SMTP inbox receipt verification also remains open. [Release checklist](../CHECKLIST.md)
