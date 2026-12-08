import { Component, input } from '@angular/core';
import { RouterLink, RouterLinkActive } from '@angular/router';
import { NgClass } from '@angular/common';
import { BadgeModule } from '@openng/optimus-ui/badge';
import { OverlayBadge } from '@openng/optimus-ui/overlaybadge';

export interface FooterLinkModel {
  href: string;
  text: string;
  badgeValue?: number;
  iconClass: string;
  iconClassFill: string;
}

@Component({
  selector: 'joshies-footer-link',
  imports: [RouterLink, NgClass, RouterLinkActive, BadgeModule, OverlayBadge],
  template: `
    <a
      class="flex h-full flex-col items-center justify-center gap-0.5 rounded-full leading-none text-neutral-600 not-aria-[current=page]:active:bg-neutral-200"
      [routerLink]="model().href"
      routerLinkActive="bg-primary-500/15 text-primary-500!"
      ariaCurrentWhenActive="page"
      #rla="routerLinkActive"
    >
      @if (model().badgeValue; as badgeValue) {
        <p-overlay-badge [value]="badgeValue" severity="danger">
          <i
            class="text-[22px]"
            [ngClass]="rla.isActive ? model().iconClassFill : model().iconClass"
          ></i>
        </p-overlay-badge>
      } @else {
        <i
          class="text-[22px]"
          [ngClass]="rla.isActive ? model().iconClassFill : model().iconClass"
        ></i>
      }
      <span
        class="text-[11px] font-semibold whitespace-nowrap group-data-compact/tab-bar:text-[10px] group-data-compact/tab-bar:tracking-tight"
        >{{ model().text }}</span
      >
    </a>
  `,
  styles: `
    :host ::ng-deep p-badge {
      height: 1rem;
      width: 1rem;
      min-width: 0;
      line-height: var(--leading-tight);
    }
  `,
  host: {
    class: 'min-w-0 grow basis-0',
  },
})
export class FooterLinkComponent {
  model = input.required<FooterLinkModel>();
}
