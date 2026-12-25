# Play at http://localhost:8124
run:
    python3 -m http.server 8124

# Put file versions in index.html. Run this after every change to js or css, before a commit
stamp:
    python3 stamp.py

# Check the syntax of every module, and the file versions
test:
    for f in js/*.js; do node --check --input-type=module < "$f" || exit 1; done
    python3 stamp.py --check

# Build a model with Blender: `just model boy`, `just model beasts` or `just model folk`. Then run `just stamp`
model name:
    /Applications/Blender.app/Contents/MacOS/Blender -b --factory-startup -P models/{{name}}.py
