import { db } from "./index";
import { authors, articles, tags, articleTags } from "./schema";
import { config } from "dotenv";

config({ path: ".env.local" });

async function seed() {
  console.log("Starting database seed...");

  try {
    // Create sample authors
    console.log("Creating authors...");
    const authorRecords = await db
      .insert(authors)
      .values([
        {
          id: crypto.randomUUID(),
          name: "Dr. Sarah Chen",
          bio: "Computer Science professor specializing in algorithms and data structures",
          email: "sarah.chen@example.com",
          website: "https://sarahchen.dev",
          imageUrl: "https://i.pravatar.cc/150?img=1",
        },
        {
          id: crypto.randomUUID(),
          name: "Michael Rodriguez",
          bio: "Senior software engineer and technical writer",
          email: "michael.r@example.com",
          website: "https://michaelr.blog",
          imageUrl: "https://i.pravatar.cc/150?img=12",
        },
        {
          id: crypto.randomUUID(),
          name: "Emily Watson",
          bio: "Full-stack developer and educator",
          email: "emily.watson@example.com",
          imageUrl: "https://i.pravatar.cc/150?img=5",
        },
      ])
      .returning();

    console.log(`Created ${authorRecords.length} authors`);

    // Create sample tags
    console.log("Creating tags...");
    const tagRecords = await db
      .insert(tags)
      .values([
        {
          id: crypto.randomUUID(),
          name: "JavaScript",
          slug: "javascript",
          description: "JavaScript programming language",
        },
        {
          id: crypto.randomUUID(),
          name: "TypeScript",
          slug: "typescript",
          description: "TypeScript programming language",
        },
        {
          id: crypto.randomUUID(),
          name: "React",
          slug: "react",
          description: "React library for building UIs",
        },
        {
          id: crypto.randomUUID(),
          name: "Node.js",
          slug: "nodejs",
          description: "Node.js runtime environment",
        },
        {
          id: crypto.randomUUID(),
          name: "Web Development",
          slug: "web-development",
          description: "General web development topics",
        },
        {
          id: crypto.randomUUID(),
          name: "Databases",
          slug: "databases",
          description: "Database systems and design",
        },
        {
          id: crypto.randomUUID(),
          name: "Algorithms",
          slug: "algorithms",
          description: "Algorithms and data structures",
        },
      ])
      .returning();

    console.log(`Created ${tagRecords.length} tags`);

    // Create sample articles at various levels
    console.log("Creating articles...");
    const articleData = [
      // Level 0 articles (beginner)
      {
        authorId: authorRecords[2].id,
        title: "Introduction to Web Development",
        summary:
          "Learn the basics of HTML, CSS, and JavaScript to build your first website.",
        content: `# Introduction to Web Development

Web development is the process of creating websites and web applications. In this beginner-friendly guide, we'll cover the three fundamental technologies:

## HTML - Structure
HTML (HyperText Markup Language) provides the structure of web pages. It uses tags to define elements like headings, paragraphs, and links.

## CSS - Styling
CSS (Cascading Style Sheets) controls the visual appearance of your website, including colors, fonts, and layouts.

## JavaScript - Interactivity
JavaScript adds interactive features to websites, making them dynamic and responsive to user actions.

Let's start with a simple example...`,
        level: 0,
        estimatedReadingMinutes: 8,
        tags: ["Web Development", "JavaScript"],
      },
      {
        authorId: authorRecords[1].id,
        title: "Your First JavaScript Program",
        summary: "Write your first JavaScript program and understand basic syntax.",
        content: `# Your First JavaScript Program

Welcome to JavaScript programming! Let's write your first program together.

## Hello World
The classic first program in any language is "Hello World". In JavaScript, it's simple:

\`\`\`javascript
console.log("Hello, World!");
\`\`\`

## Variables
Variables store data. You can declare them using \`let\` or \`const\`:

\`\`\`javascript
let name = "Alice";
const age = 25;
\`\`\`

Keep practicing and you'll be building amazing things in no time!`,
        level: 0,
        estimatedReadingMinutes: 5,
        tags: ["JavaScript"],
      },
      // Level 1 articles
      {
        authorId: authorRecords[0].id,
        title: "Understanding JavaScript Functions",
        summary:
          "Deep dive into functions, parameters, and return values in JavaScript.",
        content: `# Understanding JavaScript Functions

Functions are reusable blocks of code that perform specific tasks.

## Function Declaration
\`\`\`javascript
function greet(name) {
  return "Hello, " + name + "!";
}
\`\`\`

## Arrow Functions
Modern JavaScript includes arrow functions for concise syntax:
\`\`\`javascript
const greet = (name) => "Hello, " + name + "!";
\`\`\`

## Practice
Try creating your own functions to solidify your understanding!`,
        level: 1,
        estimatedReadingMinutes: 10,
        tags: ["JavaScript"],
      },
      {
        authorId: authorRecords[2].id,
        title: "Introduction to React Components",
        summary: "Learn how to build reusable UI components with React.",
        content: `# Introduction to React Components

React is built around the concept of components - reusable pieces of UI.

## Function Components
\`\`\`jsx
function Welcome(props) {
  return <h1>Hello, {props.name}</h1>;
}
\`\`\`

## Using Components
\`\`\`jsx
<Welcome name="Alice" />
\`\`\`

Components make it easy to build complex UIs from simple pieces!`,
        level: 1,
        estimatedReadingMinutes: 12,
        tags: ["React", "JavaScript"],
      },
      // Level 2 articles
      {
        authorId: authorRecords[0].id,
        title: "Asynchronous JavaScript: Promises and Async/Await",
        summary:
          "Master asynchronous programming with Promises and async/await syntax.",
        content: `# Asynchronous JavaScript

JavaScript handles asynchronous operations using Promises and async/await.

## Promises
\`\`\`javascript
fetch('https://api.example.com/data')
  .then(response => response.json())
  .then(data => console.log(data))
  .catch(error => console.error(error));
\`\`\`

## Async/Await
A more readable way to work with Promises:
\`\`\`javascript
async function fetchData() {
  try {
    const response = await fetch('https://api.example.com/data');
    const data = await response.json();
    console.log(data);
  } catch (error) {
    console.error(error);
  }
}
\`\`\`

Understanding async code is crucial for modern JavaScript development!`,
        level: 2,
        estimatedReadingMinutes: 15,
        tags: ["JavaScript"],
      },
      {
        authorId: authorRecords[1].id,
        title: "TypeScript Basics: Adding Types to JavaScript",
        summary: "Introduction to TypeScript and static type checking.",
        content: `# TypeScript Basics

TypeScript adds static typing to JavaScript, catching errors before runtime.

## Basic Types
\`\`\`typescript
let name: string = "Alice";
let age: number = 25;
let isActive: boolean = true;
\`\`\`

## Interfaces
\`\`\`typescript
interface User {
  name: string;
  age: number;
  email: string;
}
\`\`\`

TypeScript helps you write more robust and maintainable code!`,
        level: 2,
        estimatedReadingMinutes: 12,
        tags: ["TypeScript", "JavaScript"],
      },
      // Level 3 articles
      {
        authorId: authorRecords[0].id,
        title: "Advanced React Patterns: Custom Hooks",
        summary: "Learn to create custom React hooks for code reusability.",
        content: `# Advanced React Patterns: Custom Hooks

Custom hooks let you extract component logic into reusable functions.

## Creating a Custom Hook
\`\`\`jsx
function useLocalStorage(key, initialValue) {
  const [value, setValue] = useState(() => {
    const stored = localStorage.getItem(key);
    return stored ? JSON.parse(stored) : initialValue;
  });

  useEffect(() => {
    localStorage.setItem(key, JSON.stringify(value));
  }, [key, value]);

  return [value, setValue];
}
\`\`\`

## Using the Hook
\`\`\`jsx
function MyComponent() {
  const [name, setName] = useLocalStorage('name', 'Guest');
  // ...
}
\`\`\`

Custom hooks are a powerful pattern for sharing logic across components!`,
        level: 3,
        estimatedReadingMinutes: 18,
        tags: ["React", "JavaScript"],
      },
      {
        authorId: authorRecords[1].id,
        title: "Database Design Fundamentals",
        summary:
          "Learn the principles of good database design and normalization.",
        content: `# Database Design Fundamentals

Good database design is crucial for application performance and maintainability.

## Normalization
Normalization organizes data to reduce redundancy:
- First Normal Form (1NF): Eliminate repeating groups
- Second Normal Form (2NF): Remove partial dependencies
- Third Normal Form (3NF): Remove transitive dependencies

## Relationships
- One-to-Many: A user has many posts
- Many-to-Many: Students enroll in many courses
- One-to-One: A user has one profile

## Indexes
Indexes speed up queries but slow down writes. Choose wisely!

Proper database design sets the foundation for scalable applications.`,
        level: 3,
        estimatedReadingMinutes: 20,
        tags: ["Databases"],
      },
      // Level 4 articles
      {
        authorId: authorRecords[0].id,
        title: "Understanding Time Complexity and Big O Notation",
        summary: "Analyze algorithm efficiency using Big O notation.",
        content: `# Understanding Time Complexity

Big O notation describes how an algorithm's runtime grows with input size.

## Common Complexities
- O(1): Constant time - array access
- O(log n): Logarithmic - binary search
- O(n): Linear - simple loops
- O(n log n): Linearithmic - merge sort
- O(n²): Quadratic - nested loops

## Example Analysis
\`\`\`javascript
// O(n) - linear time
function findMax(arr) {
  let max = arr[0];
  for (let i = 1; i < arr.length; i++) {
    if (arr[i] > max) max = arr[i];
  }
  return max;
}
\`\`\`

Understanding complexity helps you write efficient code!`,
        level: 4,
        estimatedReadingMinutes: 16,
        tags: ["Algorithms", "JavaScript"],
      },
      {
        authorId: authorRecords[1].id,
        title: "Building RESTful APIs with Node.js",
        summary: "Design and implement RESTful APIs using Node.js and Express.",
        content: `# Building RESTful APIs with Node.js

REST (Representational State Transfer) is an architectural style for web services.

## HTTP Methods
- GET: Retrieve resources
- POST: Create resources
- PUT: Update resources
- DELETE: Delete resources

## Example with Express
\`\`\`javascript
const express = require('express');
const app = express();

app.get('/api/users/:id', (req, res) => {
  // Fetch and return user
});

app.post('/api/users', (req, res) => {
  // Create new user
});
\`\`\`

## Best Practices
- Use proper status codes
- Version your API
- Implement authentication
- Document your endpoints

RESTful APIs are the backbone of modern web applications!`,
        level: 4,
        estimatedReadingMinutes: 22,
        tags: ["Node.js", "Web Development"],
      },
    ];

    const createdArticles = [];
    for (const article of articleData) {
      const created = await db
        .insert(articles)
        .values({
          id: crypto.randomUUID(),
          authorId: article.authorId,
          title: article.title,
          summary: article.summary,
          content: article.content,
          level: article.level,
          estimatedReadingMinutes: article.estimatedReadingMinutes,
          isPublished: true,
          publishedAt: new Date(),
        })
        .returning();

      createdArticles.push({ ...created[0], tagNames: article.tags });
    }

    console.log(`Created ${createdArticles.length} articles`);

    // Link articles to tags
    console.log("Linking articles to tags...");
    let tagLinksCount = 0;
    for (const article of createdArticles) {
      for (const tagName of article.tagNames) {
        const tag = tagRecords.find((t) => t.name === tagName);
        if (tag) {
          await db.insert(articleTags).values({
            id: crypto.randomUUID(),
            articleId: article.id,
            tagId: tag.id,
          });
          tagLinksCount++;
        }
      }
    }

    console.log(`Created ${tagLinksCount} article-tag links`);

    console.log("\nSeed completed successfully!");
    console.log("Summary:");
    console.log(`- ${authorRecords.length} authors`);
    console.log(`- ${tagRecords.length} tags`);
    console.log(`- ${createdArticles.length} articles`);
    console.log(`- ${tagLinksCount} article-tag links`);
  } catch (error) {
    console.error("Error seeding database:", error);
    throw error;
  }
}

seed()
  .then(() => {
    console.log("\nSeeding finished. You can now start the development server.");
    process.exit(0);
  })
  .catch((error) => {
    console.error("Seeding failed:", error);
    process.exit(1);
  });
