import os
import ast
from collections import defaultdict

def extract_imports_from_file(filepath):
    """Extract import statements from a single Python file."""
    with open(filepath, "r", encoding="utf-8") as file:
        try:
            tree = ast.parse(file.read(), filename=filepath)
        except SyntaxError as e:
            print(f"Syntax error in {filepath}: {e}")
            return []

    imports = []
    for node in ast.walk(tree):
        if isinstance(node, ast.Import):
            for alias in node.names:
                imports.append(alias.name.split('.')[0])
        elif isinstance(node, ast.ImportFrom):
            if node.module:
                imports.append(node.module.split('.')[0])
    return imports

def find_all_imports(directory):
    all_imports = defaultdict(set)

    for root, dirs, files in os.walk(directory):
        for file in files:
            if file.endswith(".py"):
                full_path = os.path.join(root, file)
                imports = extract_imports_from_file(full_path)
                for imp in imports:
                    all_imports[imp].add(full_path)

    return all_imports

if __name__ == "__main__":
    base_dir = "backend"
    all_imports = find_all_imports(base_dir)

    print("\n📦 All Python imports found in 'backend/' folder:\n")
    for imp, files in sorted(all_imports.items()):
        print(f"{imp}  (used in {len(files)} files)")
