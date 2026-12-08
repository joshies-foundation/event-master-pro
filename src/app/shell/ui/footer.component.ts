import { booleanAttribute, Component, computed, input } from '@angular/core';
import { FooterLinkComponent, FooterLinkModel } from './footer-link.component';

@Component({
  selector: 'joshies-footer',
  imports: [FooterLinkComponent],
  template: `
    <!-- Spacer -->
    <div class="h-[calc(var(--tab-bar-bottom)+4.75rem)]"></div>

    <!-- Footer -->
    <nav
      class="group/tab-bar bg-header-footer-alpha fixed inset-x-5 bottom-(--tab-bar-bottom) z-50 mx-auto flex h-15 max-w-md items-stretch gap-1 rounded-full border border-standard-border-color p-1.5 shadow-lg backdrop-blur-xl data-compact:inset-x-3 data-compact:gap-0 data-compact:p-1 dark:shadow-black/40"
      [attr.data-compact]="compact() || null"
    >
      @for (footerLink of footerLinks(); track footerLink.href) {
        <joshies-footer-link [model]="footerLink" />
      }

      <!-- Disabled Cover -->
      @if (disabled()) {
        <div
          class="absolute inset-0 rounded-full bg-app-background-color/70"
        ></div>
      }
    </nav>
  `,
  host: {
    // the bar dips into the home indicator zone, like iOS floating tab bars
    class:
      '[--tab-bar-bottom:max(0.75rem,env(safe-area-inset-bottom,0px)_-_0.75rem)]',
  },
})
export class FooterComponent {
  footerLinks = input.required<FooterLinkModel[]>();
  disabled = input(false, { transform: booleanAttribute });

  // past 5 tabs, labels like "Analytics" need tighter spacing to fit a 375px-wide phone
  readonly compact = computed(() => this.footerLinks().length > 5);
}
