import { FONT_FILES } from './files.generated';

// Prefixed so a locally installed Playpen Sans doesn't shadow the bundled font.
const FAMILY = 'Paper and Ink Playpen Sans';
export const FONT_STACK = `"${FAMILY}", sans-serif`;

export class FontRegistry {
	private faces = new Map<Document, FontFace[]>();

	async load(doc: Document): Promise<void> {
		await Promise.all(this.attach(doc).map((face) => face.load()));
	}

	attach(doc: Document): FontFace[] {
		let faces = this.faces.get(doc);
		if (faces) return faces;
		// FontFace objects belong to the window that created them.
		const Face = (doc.win as Window & { FontFace: typeof FontFace }).FontFace;
		faces = FONT_FILES.map(
			(f) => new Face(FAMILY, f.data.buffer.slice(f.data.byteOffset, f.data.byteOffset + f.data.byteLength), { weight: f.weight, unicodeRange: f.unicodeRange }),
		);
		for (const face of faces) doc.fonts.add(face);
		this.faces.set(doc, faces);
		return faces;
	}

	unload(): void {
		for (const [doc, faces] of this.faces) for (const face of faces) doc.fonts.delete(face);
		this.faces.clear();
	}
}
