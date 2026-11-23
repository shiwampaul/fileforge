# Roadmap

- [x] Full browser test of every tool (23 cases: conversions, organize, secure) — all pass
- [x] Investigate password-protection report — encryption verified strong (pypdf re-open test); "second open without password" is viewer session caching
- [x] Fix image-based tools (pdfjs legacy build under Vite)
- [x] Compress, merge, split, select pages, delete pages, rotate, watermark, protect available for every document type (Word, Excel, PowerPoint, images, text…) — non-PDF inputs are converted to PDF, processed, and converted back, with a "keep original format / PDF" choice
- [x] Clearer error when page numbers exceed document length
- [x] Preserve PDF spacing, font appearance, images, and page layout in Word, Excel, and PowerPoint conversions, with editable-text mode retained
- [x] Download password-protected results directly as encrypted PDFs instead of ZIP files
- [x] Make the homepage and conversion dialog fit and remain usable on mobile screens
- [x] Encrypt uploaded videos and download a password-unlocked browser player; verified wrong passwords, actual playback and re-locking
- [x] Build full-content analysis into plain-language section guides and diagram-rich downloadable PDFs and PowerPoints
- [ ] Make long-content analysis reliable by splitting large inputs into parts and combining their notes
