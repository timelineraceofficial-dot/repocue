# Contributing

Use Node.js 22.14 or later. Run `node --test` and `node examples/demo.js` from the root. No install step is required. The directory link test needs permission to create a temporary junction on Windows.

For a rule change, include a small inert example and a benign counterexample. Explain the trigger, expected severity and likely false positives. Use example.invalid for simulated commands and never execute fixture code. Keep remote tests offline through the injected transport. Include Windows and POSIX cases for shell changes.

Submit focused pull requests. Keep issue examples free of secrets and personal data. See [security reporting](SECURITY.md) for sensitive issues.
