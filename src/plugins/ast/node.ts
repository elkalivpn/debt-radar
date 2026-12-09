export interface AstPoint {
  row: number;
  column: number;
}

export interface AstNode {
  type: string;
  text: string;
  hasError: boolean;
  startPosition: AstPoint;
  endPosition: AstPoint;
  children: AstNode[];
}

export interface AstParser {
  setLanguage(language: unknown): void;
  parse(source: string): { rootNode: AstNode };
}
