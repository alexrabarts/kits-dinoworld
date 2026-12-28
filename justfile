# Play at http://localhost:8124
run:
    python3 -m http.server 8124

# Put file versions in index.html. Run this after every change to js or css, before a commit
stamp:
    python3 stamp.py

# Check the syntax of every module, the graphics levels and the file versions
test:
    for f in js/*.js; do node --check --input-type=module < "$f" || exit 1; done
    node --test tests/*.test.mjs > /dev/null || node --test tests/*.test.mjs
    node voice/lines.mjs --check
    python3 stamp.py --check

# Build a model with Blender: `just model boy`, `just model girl`, `just model beasts` or `just model folk`. `just model beasts --night` builds the night animals. Then run `just stamp`
model name *args:
    /Applications/Blender.app/Contents/MacOS/Blender -b --factory-startup -P models/{{name}}.py -- {{args}}

# Record the voice again after a change to spoken text. Then run `just stamp`
voice:
    uv run voice/voice.py

# Draw the surface textures again after a change to tex/bake.js: open http://localhost:8125/tex/bake.html and wait for "Done". Then run `just stamp`
textures:
    python3 tex/bake.py
