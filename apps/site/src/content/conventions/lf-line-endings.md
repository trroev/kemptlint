---
title: LF line endings
description: Why kemptlint ends lines with LF, not CRLF, and how to stop Git on Windows from changing them.
invisible: true
---

You can't see a line ending, but it's still part of the file. Windows traditionally uses two characters (CRLF), macOS and Linux just one (LF). When an editor switches a file from one to the other, the diff shows every line as changed, and the real change gets lost. Git for Windows checks files out with CRLF by default. To stop that, put `* text=auto eol=lf` in `.gitattributes`.
