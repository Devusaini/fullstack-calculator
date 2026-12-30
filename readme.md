# Calculator & History Web App

A clean, responsive, and functional Calculator Web Application built with Vanilla JavaScript, HTML5, and CSS3. It features arithmetic calculations, real-time calculation history, custom notes, and local storage persistence.

## Features

- **Basic & Chained Arithmetic**: Addition, Subtraction, Multiplication, Division, and Decimal operations.
- **Error Handling**: Graceful handling of division-by-zero (`Error` state).
- **Calculation History**:
  - Automatically records past calculations with calculated expressions and results.
  - Supports adding optional custom notes for each calculation.
  - Real-time search/filter history by expressions or notes.
  - Individual item deletion & clear-all options.
- **Data Persistence**: History and notes persist across page reloads using browser `LocalStorage` with safe error-handling.
- **Keyboard Shortcuts**: Complete keypad control (`0-9`, `+`, `-`, `*`, `/`, `Enter`, `Backspace`, `Escape`).
- **Input Focus Protection**: Shortcuts are safely disabled when typing inside note or search input fields.
- **Responsive Layout**: Dual-panel desktop interface that seamlessly collapses into a mobile-friendly view.

## Built With

- **HTML5** - Semantic structure and accessibility attributes (`aria-label`)
- **CSS3** - Grid & Flexbox layout with clean modern styling
- **JavaScript (ES6+)** - DOM Manipulation, Event Delegation, State Management, LocalStorage API

## How to Run Locally

1. Clone the repository:
   ```bash
   git clone [https://github.com/your-username/calculator-web-app.git](https://github.com/your-username/calculator-web-app.git)