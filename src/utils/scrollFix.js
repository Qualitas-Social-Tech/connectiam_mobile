/**
 * Utility for fixing scroll issues in the mobile app
 * when navigating between views
 */

import { nextTick } from 'vue';

/**
 * Fixes scrolling issues in view components
 * @param {string} mainElementSelector - CSS selector for the main scrollable element
 */
export function fixViewScrolling(mainElementSelector = '.view-content') {
  // Reset global document/body scroll settings
  document.documentElement.style.overflow = '';
  document.documentElement.style.height = '';
  document.body.style.overflow = '';
  document.body.style.height = '';
  
  // Find the main content element
  const mainElement = document.querySelector(mainElementSelector);
  if (!mainElement) return;
  
  // Force redraw of the element
  mainElement.style.display = 'none';
  void mainElement.offsetHeight; // Force reflow
  mainElement.style.display = 'block';
  
  // Apply explicit scroll properties with a delay to ensure it happens after any Vue transitions
  setTimeout(() => {
    mainElement.style.overflowY = 'auto';
    mainElement.style.webkitOverflowScrolling = 'touch';
    mainElement.style.height = 'calc(100vh - 60px)';
    mainElement.style.maxHeight = 'calc(100vh - 60px)';
  }, 100);
}

/**
 * Apply this to any view that needs proper scrolling 
 * Should be called in onMounted and onActivated lifecycle hooks
 */
export function setupViewForScrolling(selector) {
  // Apply immediately
  fixViewScrolling(selector);
  
  // Also apply after a short delay for reliability
  setTimeout(() => {
    fixViewScrolling(selector);
  }, 300);
} 