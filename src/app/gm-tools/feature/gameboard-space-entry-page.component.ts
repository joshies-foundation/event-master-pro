import {
  Component,
  computed,
  effect,
  inject,
  Signal,
  signal,
} from '@angular/core';
import { PageHeaderComponent } from '../../shared/ui/page-header.component';
import { HeaderLinkComponent } from '../../shared/ui/header-link.component';
import {
  PlayerService,
  PlayerWithUserAndRankInfo,
} from '../../shared/data-access/player.service';
import { NgOptimizedImage, TitleCasePipe } from '@angular/common';
import { TableModule } from '@openng/optimus-ui/table';
import { ButtonModule } from '@openng/optimus-ui/button';
import { SkeletonModule } from '@openng/optimus-ui/skeleton';
import { ActivatedRoute, Router } from '@angular/router';
import { GameboardSpaceComponent } from '../ui/gameboard-space.component';
import OverridePointsCardComponent from '../ui/override-points-card.component';
import { DialogModule } from '@openng/optimus-ui/dialog';
import { undefinedUntilAllPropertiesAreDefined } from '../../shared/util/signal-helpers';
import { GameStateService } from '../../shared/data-access/game-state.service';
import { DuelService } from '../../shared/data-access/duel.service';
import {
  FormBuilder,
  FormGroup,
  FormsModule,
  ReactiveFormsModule,
  Validators,
} from '@angular/forms';
import { toSignal } from '@angular/core/rxjs-interop';
import { defined } from '../../shared/util/rxjs-helpers';
import {
  combineLatest,
  concat,
  map,
  Observable,
  of,
  shareReplay,
  switchMap,
} from 'rxjs';
import {
  DraftRound,
  roundDraftEntries,
  RoundDraftKey,
  saveRoundDraft,
} from '../data-access/round-draft';
import { StronglyTypedTableRowDirective } from '../../shared/ui/strongly-typed-table-row.directive';
import { SelectButtonModule } from '@openng/optimus-ui/selectbutton';
import {
  GameboardSpaceEffect,
  trackByPlayerId,
  onceConfirmed,
} from '../../shared/util/supabase-helpers';
import { ModelFormGroup } from '../../shared/util/form-helpers';
import { InputNumberModule } from '@openng/optimus-ui/inputnumber';
import { GameboardService } from '../../shared/data-access/gameboard.service';
import { ReturnSpaceWithIdIfItsEffectIsPipe } from '../../shared/ui/return-space-with-id-if-its-effect-is.pipe';
import { LoseOrGainPipe } from '../ui/lose-or-gain.pipe';
import { GameboardSpaceModel } from '../../shared/util/supabase-types';
import { CheckboxModule } from '@openng/optimus-ui/checkbox';
import NewDuelComponent from '../ui/new-duel.component';
import { NumberSignColorClassPipe } from '../../shared/ui/number-sign-color-class.pipe';

interface GameboardSpaceEntryFormKeys {
  distanceTraveled: number;
  gameboardSpaceId: number;
  decision?: 'points' | 'activity';
  triggersDuel: boolean;
  triggeredDuelCreated: boolean;
  chancePointsAmount: number;
}
export type GameboardSpaceEntryFormModel = Record<
  string,
  GameboardSpaceEntryFormKeys
>;

@Component({
  selector: 'joshies-space-entry-page',
  template: `
    <joshies-page-header headerText="Move Entry" alwaysSmall>
      <joshies-header-link
        text="GM Tools"
        routerLink=".."
        chevronDirection="left"
      />
    </joshies-page-header>

    @if (viewModel(); as vm) {
      <p class="mt-8 mb-4">
        Enter gameboard moves for turn
        <strong>{{ vm.roundNumber }}</strong>
      </p>
      <!-- Fixed layout allows individual scrolling of cells instead of whole table -->
      <p-table
        [value]="vm.players!"
        [defaultSortOrder]="-1"
        [formGroup]="vm.formGroup"
        sortField="score"
        [sortOrder]="-1"
        [scrollable]="true"
        [rowTrackBy]="trackByPlayerId"
        [tableStyle]="{ 'table-layout': 'fixed' }"
      >
        <ng-template #header>
          <tr>
            <th class="w-32 p-0"></th>
            <th class="p-0"></th>
          </tr>
        </ng-template>
        <ng-template
          #body
          [joshiesStronglyTypedTableRow]="vm.players!"
          let-player
        >
          <tr [formGroupName]="player.player_id">
            <!-- Player -->
            <td>
              <div class="-py-2 flex flex-row items-center gap-2">
                <img
                  [ngSrc]="player.avatar_url"
                  alt=""
                  width="32"
                  height="32"
                  class="size-8 rounded-full bg-neutral-100"
                />
                {{ player.display_name }}
              </div>
            </td>
            <!-- Distance -->
            <td class="overflow-hidden text-right">
              <div class="flex flex-row items-center justify-end gap-2">
                <p-button
                  label="Override Points"
                  icon="pi pi-wallet"
                  styleClass="p-button-text"
                  (onClick)="openOverridePointsDialog(player.player_id)"
                />
                <p-input-number
                  formControlName="distanceTraveled"
                  [maxFractionDigits]="0"
                  [showButtons]="true"
                  buttonLayout="horizontal"
                  [step]="1"
                  incrementButtonIcon="pi pi-plus"
                  decrementButtonIcon="pi pi-minus"
                  inputStyleClass="w-full font-semibold text-center"
                  placeholder="Dice Roll"
                />
                <label>
                  Duel?
                  <p-checkbox
                    binary
                    formControlName="triggersDuel"
                    [readonly]="
                      vm.formValue[player.player_id].triggeredDuelCreated
                    "
                  />
                </label>
              </div>

              @if (
                vm.formValue[player.player_id].triggersDuel &&
                !vm.formValue[player.player_id].triggeredDuelCreated
              ) {
                <joshies-new-duel
                  [challenger]="player"
                  [inline]="true"
                  (submitted)="duelCreated(player.player_id)"
                />
              }

              <!-- Space -->
              <div class="mt-2 overflow-x-auto text-nowrap">
                <p-select-button
                  [options]="vm.gameboardSpaces"
                  optionLabel="id"
                  optionValue="id"
                  formControlName="gameboardSpaceId"
                  [allowEmpty]="false"
                >
                  <ng-template #item let-gameboardSpace>
                    <joshies-gameboard-space [model]="gameboardSpace" />
                  </ng-template>
                </p-select-button>
              </div>

              <!-- If player must choose between gaining/losing points and doing an activity, show the options here-->
              @if (
                vm.gameboardSpaces
                  | returnSpaceWithIdIfItsEffectIs
                    : vm.formValue[player.player_id].gameboardSpaceId
                    : GameboardSpaceEffect.GainPointsOrDoActivity;
                as space
              ) {
                <p-select-button
                  [options]="[
                    {
                      label:
                        ($any(space.effect_data)?.pointsGained ?? 0
                          | loseOrGain
                          | titlecase) + ' points',
                      value: 'points',
                    },
                    {
                      label:
                        $any(space.effect_data)?.alternativeActivity ??
                        'Do activity',
                      value: 'activity',
                    },
                  ]"
                  formControlName="decision"
                  styleClass="mt-2"
                />
              }

              @if (
                vm.gameboardSpaces
                  | returnSpaceWithIdIfItsEffectIs
                    : vm.formValue[player.player_id].gameboardSpaceId
                    : GameboardSpaceEffect.ChancePoints
              ) {
                <p-input-number
                  formControlName="chancePointsAmount"
                  [maxFractionDigits]="0"
                  [showButtons]="true"
                  buttonLayout="horizontal"
                  [step]="1"
                  incrementButtonIcon="pi pi-plus"
                  decrementButtonIcon="pi pi-minus"
                  [inputStyleClass]="
                    'w-full font-semibold text-center ' +
                    (vm.formValue[player.player_id].chancePointsAmount
                      | numberSignColorClass)
                  "
                  class="mt-2"
                  placeholder="Chance points"
                  suffix=" points"
                />
              }
            </td>
          </tr>
        </ng-template>
      </p-table>

      @if (overridePointsDialogVisible()) {
        <p-dialog
          header="Override Player Points"
          [visible]="overridePointsDialogVisible()"
          [modal]="true"
          [style]="{ width: '40rem' }"
          (onHide)="closeOverridePointsDialog()"
        >
          @if (overridePointsDialogPlayerId()) {
            <joshies-override-points-card
              [playerId]="overridePointsDialogPlayerId()"
              (complete)="closeOverridePointsDialog()"
            />
          }
        </p-dialog>
      }

      <p-button
        label="Review Moves"
        styleClass="mt-6 w-full"
        (onClick)="reviewGameboardSpaces()"
        icon="pi pi-chevron-right"
        iconPos="right"
        [disabled]="formGroup()!.status === 'INVALID'"
      />
    } @else {
      <p-skeleton height="30rem" />
    }
  `,
  imports: [
    PageHeaderComponent,
    HeaderLinkComponent,
    NgOptimizedImage,
    TableModule,
    ButtonModule,
    SkeletonModule,
    GameboardSpaceComponent,
    StronglyTypedTableRowDirective,
    ReactiveFormsModule,
    SelectButtonModule,
    InputNumberModule,
    FormsModule,
    LoseOrGainPipe,
    TitleCasePipe,
    ReturnSpaceWithIdIfItsEffectIsPipe,
    CheckboxModule,
    DialogModule,
    NewDuelComponent,
    NumberSignColorClassPipe,
    OverridePointsCardComponent,
  ],
})
export default class GameboardSpaceEntryPageComponent {
  private readonly gameStateService = inject(GameStateService);
  private readonly playerService = inject(PlayerService);
  private readonly gameboardService = inject(GameboardService);
  private readonly duelService = inject(DuelService);
  private readonly formBuilder = inject(FormBuilder);
  private readonly router = inject(Router);
  private readonly activatedRoute = inject(ActivatedRoute);

  private readonly roundNumber: Signal<number | null | undefined> =
    this.gameStateService.roundNumber;

  protected readonly trackByPlayerId = trackByPlayerId;

  protected readonly overridePointsDialogVisible = signal(false);
  protected readonly overridePointsDialogPlayerId = signal<number | null>(null);

  private readonly draftRound$: Observable<DraftRound> =
    this.gameStateService.gameState$.pipe(
      map((gameState) => ({
        sessionId: gameState.session_id,
        roundNumber: gameState.round_number,
      })),
    );

  private readonly draftRound = toSignal(this.draftRound$.pipe(onceConfirmed));

  private readonly formGroup$: Observable<
    ModelFormGroup<GameboardSpaceEntryFormModel>
  > = combineLatest([
    this.playerService.players$.pipe(defined()),
    this.draftRound$,
    this.duelService.nonCanceledDuelsForThisTurn$,
  ]).pipe(
    onceConfirmed,
    map(([players, draftRound, duels]): FormGroup => {
      const initialFormValue = roundDraftEntries(
        RoundDraftKey.GameboardMoves,
        draftRound,
      ) as Partial<GameboardSpaceEntryFormModel>;
      return this.formBuilder.nonNullable.group(
        players.reduce((prev, player) => {
          const handMadeDuelExists = duels.some(
            (duel) =>
              duel.challenger_player_id === player.player_id &&
              duel.round_submit_id === null,
          );
          return {
            ...prev,
            [player.player_id]: this.formBuilder.group({
              distanceTraveled: [
                initialFormValue[player.player_id]?.distanceTraveled,
                Validators.required,
              ],
              gameboardSpaceId: [
                initialFormValue[player.player_id]?.gameboardSpaceId,
                Validators.required,
              ],
              decision: [
                initialFormValue[player.player_id]?.decision ?? 'points',
                Validators.required,
              ],
              triggersDuel: [
                (initialFormValue[player.player_id]?.triggersDuel ?? false) ||
                  handMadeDuelExists,
              ],
              triggeredDuelCreated: [
                (initialFormValue[player.player_id]?.triggeredDuelCreated ??
                  false) ||
                  handMadeDuelExists,
              ],
              chancePointsAmount: [
                initialFormValue[player.player_id]?.chancePointsAmount ?? 0,
              ],
            }),
          };
        }, {}),
      );
    }),
    shareReplay(1),
  );

  readonly formGroup: Signal<
    ModelFormGroup<GameboardSpaceEntryFormModel> | undefined
  > = toSignal(this.formGroup$);

  private readonly formValueChanges$: Observable<GameboardSpaceEntryFormModel> =
    this.formGroup$.pipe(
      switchMap(
        (formGroup) =>
          formGroup.valueChanges as Observable<GameboardSpaceEntryFormModel>,
      ),
      shareReplay(1),
    );

  private readonly formValue: Signal<GameboardSpaceEntryFormModel | undefined> =
    toSignal(
      this.formGroup$.pipe(
        switchMap(
          (formGroup) =>
            concat(
              of(formGroup.value),
              formGroup.valueChanges,
            ) as Observable<GameboardSpaceEntryFormModel>,
        ),
        shareReplay(1),
      ),
    );

  private readonly formValueChanges: Signal<
    Partial<GameboardSpaceEntryFormModel> | undefined
  > = toSignal(this.formValueChanges$);

  readonly viewModel = computed(() =>
    undefinedUntilAllPropertiesAreDefined({
      roundNumber: this.roundNumber(),
      formGroup: this.formGroup(),
      formValue: this.formValue(),
      players: this.playerService.players(),
      gameboardSpaces: this.gameboardService.gameboardSpaces() as
        GameboardSpaceModel[] | undefined,
    }),
  );

  private readonly saveFormUpdatesToLocalStorage = effect(() => {
    const entries = this.formValueChanges();
    if (entries) this.saveDraft(entries);
  });

  private saveDraft(entries: Partial<GameboardSpaceEntryFormModel>): void {
    saveRoundDraft(RoundDraftKey.GameboardMoves, {
      ...this.draftRound()!,
      entries,
    });
  }

  reviewGameboardSpaces(): void {
    this.saveDraft(this.formGroup()!.getRawValue());
    this.router.navigate(['review'], {
      relativeTo: this.activatedRoute,
    });
  }

  duelCreated(playerId: PlayerWithUserAndRankInfo['player_id']): void {
    const formGroup = this.formGroup();
    if (!formGroup) return;
    const playerGroup = formGroup.get(String(playerId));
    if (playerGroup) {
      playerGroup.patchValue({ triggeredDuelCreated: true });
    }
  }

  openOverridePointsDialog(playerId: number): void {
    this.overridePointsDialogPlayerId.set(playerId);
    this.overridePointsDialogVisible.set(true);
  }

  closeOverridePointsDialog(): void {
    this.overridePointsDialogVisible.set(false);
  }

  protected readonly GameboardSpaceEffect = GameboardSpaceEffect;
}
