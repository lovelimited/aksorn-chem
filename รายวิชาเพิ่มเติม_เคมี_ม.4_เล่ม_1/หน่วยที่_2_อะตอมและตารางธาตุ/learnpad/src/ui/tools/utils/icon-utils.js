/**
 * LearnPad Icon Utilities
 * Shared functions for icon loading and SVG creation
 */

(function(window) {
    'use strict';

    const LearnpadIconUtils = {
        /**
         * Preload SVG icons for rendering
         */
        preloadIcons() {
            const icons = [
                { key: 'link', path: 'learnpad/images/assets-link-whiteboard.svg' }
                // Add more icons here as needed (video, image, etc.)
            ];
            
            icons.forEach(({ key, path }) => {
                const img = new Image();
                img.src = path;
                img.onload = () => {
                    // Icon loaded successfully
                };
                img.onerror = () => {
                    console.error(`[LearnPad Whiteboard] Failed to load icon: ${key} from ${path}`);
                };
                this.iconImages[key] = img;
            });
        },

        /**
         * Create file icon SVG element
         * @returns {SVGElement}
         */
        createFileIconSVG() {
            const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
            svg.setAttribute('width', '12');
            svg.setAttribute('height', '12');
            svg.setAttribute('viewBox', '0 0 12 12');
            svg.setAttribute('fill', 'none');
            svg.style.cssText = 'margin-right: 5px; margin-bottom: 3px; vertical-align: middle;';
            
            const g = document.createElementNS('http://www.w3.org/2000/svg', 'g');
            g.setAttribute('clip-path', 'url(#clip0_8042_26234)');
            
            const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
            path.setAttribute('d', 'M11.6001 8.4375V0.5625C11.6001 0.250781 11.3374 0 11.0108 0H2.95724C1.6559 0 0.600098 1.00781 0.600098 2.25V9.75C0.600098 10.9922 1.6559 12 2.95724 12H11.0108C11.3374 12 11.6001 11.7492 11.6001 11.4375V11.0625C11.6001 10.8867 11.5142 10.7273 11.3816 10.6242C11.2784 10.2633 11.2784 9.23438 11.3816 8.87344C11.5142 8.77266 11.6001 8.61328 11.6001 8.4375ZM3.74295 3.14062C3.74295 3.06328 3.80925 3 3.89028 3H9.09563C9.17666 3 9.24295 3.06328 9.24295 3.14062V3.60938C9.24295 3.68672 9.17666 3.75 9.09563 3.75H3.89028C3.80925 3.75 3.74295 3.68672 3.74295 3.60938V3.14062ZM3.74295 4.64062C3.74295 4.56328 3.80925 4.5 3.89028 4.5H9.09563C9.17666 4.5 9.24295 4.56328 9.24295 4.64062V5.10938C9.24295 5.18672 9.17666 5.25 9.09563 5.25H3.89028C3.80925 5.25 3.74295 5.18672 3.74295 5.10938V4.64062ZM9.96483 10.5H2.95724C2.52264 10.5 2.17153 10.1648 2.17153 9.75C2.17153 9.3375 2.5251 9 2.95724 9H9.96483C9.91818 9.40078 9.91818 10.0992 9.96483 10.5Z');
            path.setAttribute('fill', '#5C5E70');
            
            g.appendChild(path);
            
            const defs = document.createElementNS('http://www.w3.org/2000/svg', 'defs');
            const clipPath = document.createElementNS('http://www.w3.org/2000/svg', 'clipPath');
            clipPath.setAttribute('id', 'clip0_8042_26234');
            const rect = document.createElementNS('http://www.w3.org/2000/svg', 'rect');
            rect.setAttribute('width', '12');
            rect.setAttribute('height', '12');
            rect.setAttribute('fill', 'white');
            clipPath.appendChild(rect);
            defs.appendChild(clipPath);
            
            svg.appendChild(g);
            svg.appendChild(defs);
            
            return svg;
        },
        
        /**
         * Create copy icon SVG element
         * @returns {SVGElement}
         */
        createCopyIconSVG() {
            const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
            svg.setAttribute('width', '12');
            svg.setAttribute('height', '12');
            svg.setAttribute('viewBox', '0 0 12 12');
            svg.setAttribute('fill', 'none');
            svg.style.cssText = 'margin-left: 4px; vertical-align: middle;';
            
            const g = document.createElementNS('http://www.w3.org/2000/svg', 'g');
            g.setAttribute('clip-path', 'url(#clip0_8042_26232)');
            
            const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
            path.setAttribute('d', 'M7.5 0.5H2C1.45 0.5 1 0.95 1 1.5V8C1 8.275 1.225 8.5 1.5 8.5C1.775 8.5 2 8.275 2 8V2C2 1.725 2.225 1.5 2.5 1.5H7.5C7.775 1.5 8 1.275 8 1C8 0.725 7.775 0.5 7.5 0.5ZM7.795 2.795L10.21 5.21C10.395 5.395 10.5 5.65 10.5 5.915V10.5C10.5 11.05 10.05 11.5 9.5 11.5H3.995C3.445 11.5 3 11.05 3 10.5L3.005 3.5C3.005 2.95 3.45 2.5 4 2.5H7.085C7.35 2.5 7.605 2.605 7.795 2.795ZM7.5 6H9.75L7 3.25V5.5C7 5.775 7.225 6 7.5 6Z');
            path.setAttribute('fill', '#5C5E70');
            
            g.appendChild(path);
            
            const defs = document.createElementNS('http://www.w3.org/2000/svg', 'defs');
            const clipPath = document.createElementNS('http://www.w3.org/2000/svg', 'clipPath');
            clipPath.setAttribute('id', 'clip0_8042_26232');
            const rect = document.createElementNS('http://www.w3.org/2000/svg', 'rect');
            rect.setAttribute('width', '12');
            rect.setAttribute('height', '12');
            rect.setAttribute('fill', 'white');
            clipPath.appendChild(rect);
            defs.appendChild(clipPath);
            
            svg.appendChild(g);
            svg.appendChild(defs);
            
            return svg;
        }
    };

    window.LearnpadIconUtils = LearnpadIconUtils;
})(window);
