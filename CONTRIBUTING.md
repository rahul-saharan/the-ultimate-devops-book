# Help with this book

Small corrections are as welcome as new chapters. Please be kind to each other, see the [code of conduct](CODE_OF_CONDUCT.md).

## You found a mistake

Open an issue. Write the name of the chapter, the sentence or command, and what is wrong. A link to the official documentation helps a lot.

## You want to change a chapter

1. Edit the file in `content/`. The rules for text, boxes, diagrams and console drawings are in the [AUTHOR_GUIDE.md](AUTHOR_GUIDE.md).
2. Run `python3 scripts/build.py`. It must say `Everything is fine.`
3. Look at it: `python3 -m http.server 8000`, then <http://localhost:8000>.
4. Commit your chapter **together** with the files that the script changed: `toc.json`, `index.html`, `ch/`, `sitemap.xml` and `data/search-index.json`.

## How we write

- **Very simple words.** Short sentences, at most about 25 words. Explain every hard word when it comes the first time.
- **Show it.** A diagram for each idea, and a console drawing when the reader must click something.
- **Say what it costs,** and how to delete it.
- **Try everything first.** Commands and results come from a real terminal, not from memory.
- Use the placeholders `111122223333`, `us-east-1`, `my-name` and `example.com`. Never real account numbers, names or keys.
- Every chapter ends with an exercise **with answers**, a summary, and questions. Write the answers as one paragraph: `> **Answers:** 1. ... 2. ...`. The book hides them until the reader clicks.

## What does not fit

Advertising, lists of links without an explanation, and stories about real companies without a public source.

## Licence

With your contribution you agree that it is published under [CC BY-SA 4.0](LICENSE).
