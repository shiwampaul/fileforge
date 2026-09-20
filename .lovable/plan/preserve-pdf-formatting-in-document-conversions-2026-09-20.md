# Preserve PDF formatting in document conversions

## What will change
- Make **Exact layout** the default for PDF to Word, Excel, and PowerPoint.
- Render each PDF page at high resolution and place it at its original proportions in the destination file, preserving spacing, font appearance, images, tables, and page breaks visually.
- Keep an **Editable text** choice for users who prefer editable content over exact visual fidelity.

## Format behavior
- **Word:** one original-looking PDF page per Word page.
- **PowerPoint:** one original-looking PDF page per slide.
- **Excel:** one original-looking PDF page per worksheet.
- Text-focused formats such as TXT, CSV, HTML, and Markdown remain extraction-based because they cannot represent fixed PDF page layouts exactly.

## Validation
- Convert a multi-page styled PDF into Word, Excel, and PowerPoint in both modes.
- Open the outputs and compare page count, dimensions, text sizing, spacing, and visual placement.
- Confirm password protection and downloads still work after conversion.

## Technical details
- Reuse the existing local PDF renderer; no file is uploaded.
- Generate image-backed Office files for exact-layout mode and retain the current text extraction paths for editable mode.
- Add only the workbook-generation support needed to embed page images into Excel files.
