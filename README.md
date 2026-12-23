# Healthcare Information Assistant — Real-World RAG MVP

## Problem
People need clear, understandable basic health education, but online information can be fragmented, technical, and difficult to verify. This prototype offers a document-grounded explainer for common healthcare topics using the supplied handbook.

## Important boundary
This is a general health education and document navigation prototype. It is not a diagnosis, triage, or treatment system. It must not process identifying patient information. Emergency banner matching is only a precaution and is not a clinically validated detector.

## Files
- `Healthcare_Information_Assistant_Real_World_Colab.ipynb` — complete Google Colab notebook.
- `Healthcare_Information_Handbook.pdf` — healthcare knowledge source.
- `05.Healthcare Information Assistant.docx` — project requirements document (specification only; not indexed as medical knowledge).

## Run
1. Open https://colab.research.google.com/.
2. Upload and open the `.ipynb` notebook.
3. In Colab Secrets, add `GEMINI_API_KEY` and enable notebook access.
4. Run cells in order.
5. Upload `Healthcare_Information_Handbook.pdf` when asked.
6. Launch the Gradio app from the final launch cell.

The notebook uses `gemini-3.5-flash-lite` for generation and `gemini-embedding-001` for retrieval embeddings. Model IDs can be changed in the configuration cell. API availability and limits depend on the user's Google AI Studio project.

## Architecture
PDF upload → PyPDF page extraction → RecursiveCharacterTextSplitter → Gemini embeddings → ChromaDB → top-3 retrieval → Gemini grounded response → verified source metadata + safety reminder → Gradio.

## Limitations
This is a student MVP, not a production healthcare service. Qualified clinical review, source governance, multilingual evaluation, privacy/security controls, and human escalation are required before any real-world public deployment.
