import { translate } from './i18n'
import { useMemo, useState } from 'react'
import { ReactFlow, Background, Controls, type Node, applyNodeChanges } from '@xyflow/react'
import '@xyflow/react/dist/style.css'
import { node } from '@tableverse/rules-engine'
import { useEditor } from '@tableverse/editor'
import { uid } from '@tableverse/shared'
import { triggers, effects, type RuleNode, type Graph } from '@tableverse/game-schema'
import { X, Workflow, Plus, Trash2, Undo2, Redo2 } from 'lucide-react'
import { Button, Icon, NumberBox } from './controls'

const titles = { event: translate('Événement'), condition: 'Condition', effect: 'Action' }
const labels: Record<string, string> = {
  pulse: translate('Impulsion lancée'),
  control: translate('Relais contrôlés'),
  rivals: translate('Unités adverses'),
  phase: 'Phase',
  discard: translate('Carte défaussée'),
  deal: translate('Distribution'),
  reveal: translate('Révélation'),
  set: translate('Affecter une variable'),
  multiply: translate('Multiplier une variable'),
  nextPhase: translate('Phase suivante'),
  drawCard: translate('Piocher une carte'),
  handSize: translate('Cartes en main'),
  turn: translate('Tour'),
  move: translate('Objet déplacé'),
  roll: translate('Dé lancé'),
  flip: translate('Carte retournée'),
  shuffle: translate('Paquet mélangé'),
  draw: translate('Carte piochée'),
  play: translate('Carte jouée'),
  end: translate('Fin du tour'),
  claim: translate('Conquête'),
  add: translate('Ajouter à la variable'),
  score: translate('Ajouter des points'),
  gain: translate('Gagner des ressources'),
  damage: translate('Infliger des dégâts'),
  heal: translate('Soigner'),
  advance: translate('Avancer sur le parcours'),
  win: translate('Déclarer la victoire'),
  message: translate('Afficher un message'),
  constant: translate('Constante'),
  die: translate('Résultat du dé'),
  health: translate('Vie'),
  enemyHealth: translate('Vie adverse'),
  gold: translate('Ressources'),
  progress: translate('Progression'),
  territories: translate('Territoires'),
  points: 'Points',
  variable: 'Variable',
}
const sources = [
  'control',
  'rivals',
  'phase',
  'handSize',
  'turn',
  'die',
  'health',
  'enemyHealth',
  'gold',
  'progress',
  'points',
  'territories',
  'variable',
]
export function Rules({ close }: { close: () => void }) {
  const { doc, edit, undo, past, future } = useEditor(),
    g = doc.rules
  const [selected, select] = useState(g.nodes[0]?.id ?? '')
  const [draft, preview] = useState<Node[]>()
  const current = g.nodes.find((n) => n.id === selected)
  const nodes = useMemo<Node[]>(
    () =>
      g.nodes.map((n) => {
        const label =
          n.kind === 'event'
            ? labels[n.trigger]
            : n.kind === 'condition'
              ? labels[n.source] + ' ' + n.op + ' ' + n.value
              : labels[n.effect]
        return {
          id: n.id,
          type: n.kind === 'event' ? 'input' : 'default',
          position: { x: n.x, y: n.y },
          selected: n.id === selected,
          className: n.kind,
          data: {
            label: (
              <>
                <small>{titles[n.kind]}</small>
                {label}
              </>
            ),
          },
        }
      }),
    [g, selected],
  )
  function update(f: (g: Graph) => void) {
    edit(translate('Règles'), (d) => f(d.rules))
  }
  function change(p: Partial<RuleNode>) {
    update((x) => Object.assign(x.nodes.find((n) => n.id === selected)!, p))
  }
  function add(kind: RuleNode['kind']) {
    const parent = kind === 'event' ? undefined : current
    const n = node(
      kind,
      uid(),
      parent ? parent.x : 50 + (g.nodes.length % 3) * 210,
      parent ? parent.y + 135 : 60 + Math.floor(g.nodes.length / 3) * 130,
    )
    update((x) => {
      x.nodes.push(n)
      if (parent) x.edges.push({ source: parent.id, target: n.id })
    })
    select(n.id)
  }
  function choice(
    field: 'trigger' | 'effect' | 'source' | 'op',
    label: string,
    list: readonly string[],
  ) {
    return (
      <label>
        {label}
        <select
          aria-label={label}
          value={current![field]}
          onChange={(ev) => change({ [field]: ev.target.value })}
        >
          {list.map((s) => (
            <option key={s} value={s}>
              {labels[s] ?? s}
            </option>
          ))}
        </select>
      </label>
    )
  }
  return (
    <div className="rules-page">
      <header>
        <h2>
          <Workflow /> {translate('Règles du jeu')}
        </h2>
        <Icon title={translate('Annuler')} disabled={!past.length} onClick={() => undo()}>
          <Undo2 />
        </Icon>
        <Icon title={translate('Rétablir')} disabled={!future.length} onClick={() => undo(true)}>
          <Redo2 />
        </Icon>
        <div className="spacer" />
        <Button variant="outline" onClick={close}>
          <X /> {translate('Retour à la scène')}
        </Button>
      </header>
      <div className="diagram">
        <ReactFlow
          colorMode="dark"
          fitView
          nodes={draft ?? nodes}
          edges={g.edges.map((e, i) => ({ ...e, id: String(i), animated: true }))}
          onConnect={({ source, target }) => {
            if (!g.edges.some((e) => e.source === source && e.target === target))
              update((x) => x.edges.push({ source, target }))
          }}
          onNodeClick={(_, n) => select(n.id)}
          onPaneClick={() => select('')}
          onNodesChange={(changes) => {
            if (changes.some((c) => c.type === 'position' && c.dragging))
              preview(applyNodeChanges(changes, draft ?? nodes))
          }}
          onNodeDragStop={(_, n) => {
            preview(undefined)
            update((x) => Object.assign(x.nodes.find((k) => k.id === n.id)!, n.position))
          }}
          onEdgeClick={(_, e) => update((x) => x.edges.splice(+e.id, 1))}
          deleteKeyCode={null}
          minZoom={0.2}
          maxZoom={1.5}
        >
          <Background gap={22} />
          <Controls showInteractive={false} />
        </ReactFlow>
      </div>
      <aside className="scroll stack">
        <h3>{translate('Ajouter un nœud')}</h3>
        {(Object.keys(titles) as RuleNode['kind'][]).map((k) => (
          <Button key={k} variant="outline" onClick={() => add(k)}>
            <Plus />
            {titles[k]}
          </Button>
        ))}
        <p>
          {translate(
            'Un nouveau bloc se relie au bloc sélectionné. Reliez les poignées à la souris ou cliquez sur une liaison pour la supprimer.',
          )}
        </p>
        {current && (
          <div className="stack" key={current.id}>
            <hr />
            <h3>{titles[current.kind]}</h3>
            {current.kind === 'event' && choice('trigger', translate('Déclencheur'), triggers)}
            {current.kind === 'condition' &&
              choice('op', translate('Comparaison'), ['>=', '>', '=', '<', '<='])}
            {current.kind === 'effect' && choice('effect', translate('Effet'), effects)}
            {current.kind !== 'event' &&
              !(current.kind === 'effect' && ['win', 'message'].includes(current.effect)) && (
                <>
                  {choice(
                    'source',
                    'Source',
                    current.kind === 'condition' ? sources : ['constant', ...sources],
                  )}
                  {(current.kind === 'condition' || current.source === 'constant') && (
                    <label>
                      {translate('Valeur')}
                      <NumberBox
                        label={translate('Valeur')}
                        value={current.value}
                        step={1}
                        onChange={(value) => change({ value })}
                      />
                    </label>
                  )}
                  {(current.source === 'variable' ||
                    ['add', 'set', 'multiply'].includes(current.effect)) && (
                    <label>
                      Variable
                      <input
                        defaultValue={current.key}
                        onBlur={(ev) => change({ key: ev.target.value })}
                      />
                    </label>
                  )}
                </>
              )}
            {current.kind === 'effect' && current.effect === 'message' && (
              <input
                maxLength={120}
                aria-label="Message"
                value={current.text}
                onChange={(ev) => change({ text: ev.target.value })}
              />
            )}
            <Button
              variant="danger"
              onClick={() => {
                update((x) => {
                  x.nodes = x.nodes.filter((n) => n.id !== selected)
                  x.edges = x.edges.filter((e) => e.source !== selected && e.target !== selected)
                })
                select('')
              }}
            >
              <Trash2 /> {translate('Supprimer le nœud')}
            </Button>
          </div>
        )}
        <p>
          {translate(
            'Le journal de test indique les conditions évaluées et les valeurs appliquées. Les cycles sont interdits.',
          )}
        </p>
      </aside>
    </div>
  )
}
