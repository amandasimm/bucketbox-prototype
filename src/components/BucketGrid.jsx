import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { DndContext, DragOverlay, PointerSensor, closestCenter, useDndContext, useDraggable, useDroppable, useSensor, useSensors } from '@dnd-kit/core'
import BucketForm from './BucketForm.jsx'
import BucketEmpty from './BucketEmpty.jsx'
import DashedOutline from './DashedOutline.jsx'
import DeleteBucketDialog from './DeleteBucketDialog.jsx'
import EmailRow from './EmailRow.jsx'
import Icon from './Icon.jsx'
import IconButton from './IconButton.jsx'
import Resizer from './Resizer.jsx'
import { bucketStyle } from '../utils/bucketColors.js'
import { newestFirst } from '../utils/dates.js'

// The bucket's 3-dot menu: Edit bucket and Delete bucket (PRD F2)
export function BucketMenu({ bucket, onEdit, onDelete, onReorder, onRules, onToggleCollapse }) {
  const [open, setOpen] = useState(false)
  const wrapRef = useRef(null)
  const menuRef = useRef(null)
  const [opensUp, setOpensUp] = useState(false)

  // Near the bottom of the page the menu opens upward, so it is never cut off
  // (Amanda, 2026-12-07). It measures against the scrolling area it sits in, or the window.
  useLayoutEffect(() => {
    if (!open) {
      setOpensUp(false)
      return
    }
    const menu = menuRef.current
    const button = wrapRef.current.querySelector('.icon-button')
    let area = wrapRef.current.parentElement
    while (area && area !== document.body && !/(auto|scroll|hidden)/.test(getComputedStyle(area).overflowY)) area = area.parentElement
    const areaBox = area && area !== document.body ? area.getBoundingClientRect() : { top: 0, bottom: window.innerHeight }
    const bottom = Math.min(areaBox.bottom, window.innerHeight)
    const top = Math.max(areaBox.top, 0)
    const buttonBox = button.getBoundingClientRect()
    const needed = menu.offsetHeight + 8
    setOpensUp(buttonBox.bottom + needed > bottom && buttonBox.top - needed >= top)
  }, [open])

  useEffect(() => {
    if (!open) return
    menuRef.current?.querySelector('button')?.focus({ preventScroll: true }) // the page doesn't jump while the menu picks a side
    function onPointerDown(event) {
      if (!wrapRef.current.contains(event.target)) setOpen(false)
    }
    function onKeyDown(event) {
      if (event.key === 'Escape') {
        setOpen(false)
        wrapRef.current.querySelector('.icon-button')?.focus()
      }
    }
    document.addEventListener('pointerdown', onPointerDown)
    document.addEventListener('keydown', onKeyDown)
    return () => {
      document.removeEventListener('pointerdown', onPointerDown)
      document.removeEventListener('keydown', onKeyDown)
    }
  }, [open])

  return (
    <div className="bucket-menu-wrap" ref={wrapRef}>
      <IconButton
        label={`Options for the ${bucket.name} bucket`}
        tooltip={null} // no hover text: it covered the menu (Amanda, 2026-11-27); screen readers still hear the label
        onClick={() => setOpen(!open)}
      >
        <Icon name="more_vert" size={20} />
      </IconButton>
      {open && (
        <div className={`bucket-menu${opensUp ? ' opens-up' : ''}`} role="menu" aria-label={`${bucket.name} bucket`} ref={menuRef}>
          <button
            type="button"
            role="menuitem"
            className="move-menu-item"
            onClick={() => {
              setOpen(false)
              onEdit()
            }}
          >
            <Icon name="edit" size={20} />
            Edit bucket
          </button>
          {/* Auto-sort rules (PRD F14; brief 1b): opens the bucket's rules panel */}
          {onRules && (
            <button
              type="button"
              role="menuitem"
              className="move-menu-item bucket-menu-rules"
              onClick={() => {
                setOpen(false)
                onRules()
              }}
            >
              <Icon name="automation" size={20} />
              Auto-sort rules {/* was "Rules"; matches the checklist (Amanda, 2026-12-01) */}
            </button>
          )}
          {/* Collapsed buckets (PRD F17): the only control, on the home page only */}
          {onToggleCollapse && (
            <button
              type="button"
              role="menuitem"
              className="move-menu-item"
              onClick={() => {
                setOpen(false)
                onToggleCollapse()
              }}
            >
              <Icon name={bucket.collapsed ? 'unfold_more' : 'unfold_less'} size={20} />
              {bucket.collapsed ? 'Expand bucket' : 'Collapse bucket'}
            </button>
          )}
          {/* Only on the home page, and only when there's more than one bucket to put in order */}
          {onReorder && (
            <button
              type="button"
              role="menuitem"
              className="move-menu-item"
              onClick={() => {
                setOpen(false)
                onReorder()
              }}
            >
              <Icon name="swap_vert" size={20} />
              Reorganize buckets
            </button>
          )}
          <button
            type="button"
            role="menuitem"
            className="move-menu-item"
            onClick={() => {
              setOpen(false)
              onDelete()
            }}
          >
            <Icon name="delete" size={20} />
            Delete bucket
          </button>
        </div>
      )}
    </div>
  )
}

// A collapsed bucket: color dot, name, small count, 3-dot menu, and a scrolling peek of its emails (PRD F2).
// While an email is being dragged, the tile shows Amanda's drop-target design: a dashed
// outline and light see-through tint in the bucket's own color, a "+" and the bucket name.
// The tile under the pointer switches to a stronger, solid version (BUILD-LOG, 2026-10-30).
// The line at the bottom of a tile with rules (PRD F14; brief 1e): "2 rules on" opens the rules
// panel; when every rule is paused, "Rules paused" with Resume. No rules, no footer.
function RulesFooter({ bucket, onRules, onResume }) {
  const rules = (bucket.rules ?? []).filter((rule) => rule.criteria.length > 0)
  if (rules.length === 0) return null
  const on = rules.filter((rule) => !rule.paused).length
  if (on === 0) {
    return (
      <footer className="bucket-rules-footer is-paused">
        <Icon name="automation" size={18} />
        <span className="bucket-rules-text">Rules paused</span>
        <button type="button" className="bucket-rules-resume" onClick={onResume} aria-label={`Resume rules for ${bucket.name}`}>
          Resume
        </button>
      </footer>
    )
  }
  return (
    <footer className="bucket-rules-footer">
      <button type="button" className="bucket-rules-open" onClick={onRules} aria-label={`${on} ${on === 1 ? 'rule' : 'rules'} on. Open rules for ${bucket.name}`}>
        <Icon name="automation" size={18} />
        <span className="bucket-rules-text">
          {on} {on === 1 ? 'rule' : 'rules'} on
        </span>
      </button>
    </footer>
  )
}

function BucketTile({ bucket, bucketEmails, allEmails, autoSort, editing, children, onEdit, onDelete, onReorder, onRules, onResume, onSortBacklog, onOpenBucket, onToggleCollapse, column, covered, height, resize }) {
  // Collapsed (PRD F17; BUILD-LOG 2026-11-22): a header-only pill with the name and new count.
  // Clicking it expands it; the 3-dot menu has Collapse / Expand. It stays closed while dragging.
  const collapsed = Boolean(bucket.collapsed) && !editing
  // Tiles show no total, only how many emails are new (Amanda, 2026-11-21; PRD F2, F14)
  const newCount = bucketEmails.filter((email) => email.isNew).length
  const { active } = useDndContext()
  // An email can't be dropped back into the bucket it came from
  const isSource = active?.data.current?.email.bucketId === bucket.id
  // Tiles behind an opened bucket stay out of the way while dragging inside it
  const showTarget = active !== null && !isSource && !covered
  const { setNodeRef, isOver } = useDroppable({
    id: `bucket:${bucket.id}`,
    disabled: isSource || covered,
    data: { target: { type: 'bucket', bucket }, label: `${bucket.name} bucket${collapsed ? ', collapsed' : ''}` },
  })

  // The target sits on a wrapper around the tile (not inside it), so it can cover the tile's
  // border and rounded corners exactly instead of being clipped inside them
  return (
    <div
      ref={setNodeRef}
      className={`bucket-slot ${collapsed ? 'is-collapsed' : ''}`}
      style={{ ...bucketStyle(bucket.color), '--col': column, ...(height ? { '--bucket-height': `${height}px` } : {}) }}
    >
      {editing ? (
        children
      ) : (
        <>
          <article
            className={`bucket-tile ${showTarget ? 'is-drop-target' : ''} ${collapsed ? 'is-collapsed' : ''}`}
            aria-labelledby={`bucket-${bucket.id}`}
          >
            {/* The whole colored header (dot or emoji, name, count) opens the bucket, but not
                the 3-dot menu, which sits on top of it (PRD §5 bucket view; BUILD-LOG, 2026-10-30) */}
            <header className="bucket-header">
              <h3 id={`bucket-${bucket.id}`} className="bucket-header-title">
                <button
                  type="button"
                  className="bucket-header-button"
                  aria-label={
                    collapsed
                      ? `Expand ${bucket.name}${newCount > 0 ? `, ${newCount} new` : ''}`
                      : `Open the ${bucket.name} bucket${newCount > 0 ? `, ${newCount} new` : ''}`
                  }
                  aria-expanded={collapsed ? false : undefined}
                  onClick={() => (collapsed ? onToggleCollapse() : onOpenBucket(bucket.id))}
                >
                  {/* An emoji, if the bucket has one, takes the color dot's place */}
                  {bucket.emoji ? (
                    <span className="bucket-emoji" aria-hidden="true">{bucket.emoji}</span>
                  ) : (
                    <span className="bucket-swatch" aria-hidden="true" />
                  )}
                  <span className="bucket-name">{bucket.name}</span>
                  {newCount > 0 && <span className="bucket-new-pill">{newCount} new</span>}
                </button>
              </h3>
            </header>
            {collapsed ? null : bucketEmails.length === 0 ? (
              <BucketEmpty bucket={bucket} emails={allEmails} autoSort={autoSort} onSortBacklog={onSortBacklog} className="in-tile" />
            ) : (
              <ul className="email-list bucket-peek">
                {bucketEmails.map((email) => (
                  <EmailRow
                    key={email.id}
                    email={email}
                    variant="tile"
                    onOpen={() => onOpenBucket(bucket.id, email.id)}
                  />
                ))}
              </ul>
            )}
            {/* No rules line while auto-sort is off in settings (Amanda, 2026-11-22) */}
            {autoSort && !collapsed && <RulesFooter bucket={bucket} onRules={onRules} onResume={onResume} />}
          </article>
          <BucketMenu bucket={bucket} onEdit={onEdit} onDelete={onDelete} onReorder={onReorder} onRules={onRules} onToggleCollapse={onToggleCollapse} />
          {/* The bottom edge drags to change this bucket's height (Amanda, 2026-11-27). Not on a
              collapsed bucket, and hidden while an email is being dragged. */}
          {!collapsed && !showTarget && (
            <Resizer label={`Resize the ${bucket.name} bucket`} direction="rows" className="is-bucket-height" {...resize} />
          )}
        </>
      )}
      {showTarget && (
        <div className={`drop-target ${isOver ? 'is-over' : ''}`} aria-hidden="true">
          <DashedOutline className="drop-target-outline" inset={1.5} radius={collapsed ? 20.5 : 14.5} />
          <span className="drop-target-plus">
            <svg width="28" height="28" viewBox="0 0 28 28">
              <path d="M14 2v24M2 14h24" />
            </svg>
          </span>
          <span className="drop-target-name">{bucket.name}</span>
        </div>
      )}
    </div>
  )
}

// A bucket while buckets are being reorganized (BUILD-LOG, 2026-11-16): a drag handle in its
// header, and arrows for moving it one place earlier or later without dragging. Its emails are
// dimmed and can't be clicked until Done.
function ReorderTile({ bucket, bucketEmails, index, total, onStep }) {
  const { setNodeRef: setDragRef, listeners, isDragging } = useDraggable({ id: bucket.id })
  const { setNodeRef: setDropRef, isOver } = useDroppable({ id: bucket.id })
  return (
    <div ref={setDropRef} className="bucket-slot" style={bucketStyle(bucket.color)}>
      <article
        ref={setDragRef}
        className={`bucket-tile is-reordering ${isDragging ? 'is-lifted' : ''} ${isOver && !isDragging ? 'is-reorder-target' : ''}`}
        aria-label={`${bucket.name} bucket, position ${index + 1} of ${total}`}
      >
        <header className="bucket-header reorder-header">
          <span className="reorder-handle" {...listeners} aria-hidden="true">
            <Icon name="drag_indicator" size={20} />
          </span>
          {bucket.emoji ? (
            <span className="bucket-emoji" aria-hidden="true">{bucket.emoji}</span>
          ) : (
            <span className="bucket-swatch" aria-hidden="true" />
          )}
          <span className="bucket-name">{bucket.name}</span>
          <IconButton label={`Move ${bucket.name} earlier`} tooltip="Move earlier" tooltipAlign="right" disabled={index === 0} onClick={() => onStep(-1)}>
            <Icon name="arrow_upward" size={20} />
          </IconButton>
          <IconButton label={`Move ${bucket.name} later`} tooltip="Move later" tooltipAlign="right" disabled={index === total - 1} onClick={() => onStep(1)}>
            <Icon name="arrow_downward" size={20} />
          </IconButton>
        </header>
        <ul className="email-list bucket-peek" inert>
          {bucketEmails.map((email) => (
            <EmailRow key={email.id} email={email} variant="tile" />
          ))}
        </ul>
      </article>
    </div>
  )
}

// Reorder mode: every bucket shows its handle and arrows until Done (or Escape). It has its own
// drag area, separate from dragging emails.
function ReorderGrid({ buckets, emailsIn, bucketActions, gridProps }) {
  const [draggedId, setDraggedId] = useState(null)
  const doneRef = useRef(null)
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 4 } }))
  const dragged = buckets.find((bucket) => bucket.id === draggedId)

  useEffect(() => {
    doneRef.current?.focus()
    function onKeyDown(event) {
      if (event.key === 'Escape') bucketActions.endReorder()
    }
    document.addEventListener('keydown', onKeyDown)
    return () => document.removeEventListener('keydown', onKeyDown)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  return (
    <DndContext
      sensors={sensors}
      collisionDetection={closestCenter}
      onDragStart={({ active }) => setDraggedId(active.id)}
      onDragEnd={({ active, over }) => {
        setDraggedId(null)
        if (over) bucketActions.move(active.id, over.id)
      }}
      onDragCancel={() => setDraggedId(null)}
    >
      <div className="reorder-bar" role="group" aria-label="Reorganize buckets">
        <Icon name="swap_vert" size={20} />
        <p>Drag a bucket by its handle, or use its arrows, to change the order.</p>
        <button type="button" className="filled-button" ref={doneRef} onClick={bucketActions.endReorder}>
          Done
        </button>
      </div>
      <div {...gridProps}>
        {buckets.map((bucket, index) => (
          <ReorderTile
            key={bucket.id}
            bucket={bucket}
            bucketEmails={emailsIn(bucket)}
            index={index}
            total={buckets.length}
            onStep={(by) => bucketActions.move(bucket.id, buckets[index + by].id)}
          />
        ))}
      </div>
      <DragOverlay dropAnimation={null}>
        {dragged && (
          <div className="reorder-chip" style={bucketStyle(dragged.color)}>
            {dragged.emoji ? (
              <span className="bucket-emoji" aria-hidden="true">{dragged.emoji}</span>
            ) : (
              <span className="bucket-swatch" aria-hidden="true" />
            )}
            {dragged.name}
          </div>
        )}
      </DragOverlay>
    </DndContext>
  )
}

export default function BucketGrid({ buckets, emails, bucketActions, onOpenBucket, onRules, formRequest, autoSort = true, covered = false, reordering = false, intro }) {
  const [adding, setAdding] = useState(false)
  const [editingId, setEditingId] = useState(null)
  // Back from the rules panel without saving: the bucket's edit form opens again
  useEffect(() => {
    if (formRequest) setEditingId(formRequest.bucketId)
  }, [formRequest])
  const [deleting, setDeleting] = useState(null) // the bucket whose confirmation is open
  const addButtonRef = useRef(null)
  const gridRef = useRef(null)
  const bucketCount = useRef(buckets.length)
  // With two columns of buckets, the divider between them can be dragged. The split is the
  // first column's share of the width (null = even). No column goes below 240px (BUILD-LOG, 2026-11-16).
  const [columnSplit, setColumnSplit] = useState(null)
  function splitAt(x) {
    const grid = gridRef.current.getBoundingClientRect()
    const room = grid.width - 16
    const smallest = Math.min(0.5, 240 / room)
    const share = (x - grid.left - 8) / room
    setColumnSplit(Math.min(1 - smallest, Math.max(smallest, share)))
  }
  const dividerX = () => {
    const grid = gridRef.current.getBoundingClientRect()
    return grid.left + 8 + (grid.width - 16) * (columnSplit ?? 0.5)
  }

  // Each bucket's own height, from dragging its bottom edge (Amanda, 2026-11-27): { [id]: px }.
  // A bucket without one uses the usual height. Kept until the page reloads, like the buckets.
  // Never shorter than a header and an email, never taller than the screen's bucket area.
  const [heights, setHeights] = useState({})
  const tileOf = (id) => document.getElementById(`bucket-${id}`)?.closest('.bucket-tile')
  function setHeight(id, px) {
    const tallest = Math.max(200, window.innerHeight - 136)
    setHeights((current) => ({ ...current, [id]: Math.round(Math.min(tallest, Math.max(140, px))) }))
  }
  const resizeFor = (id) => ({
    onMove: (y) => {
      const tile = tileOf(id)
      if (tile) setHeight(id, y - tile.getBoundingClientRect().top)
    },
    onNudge: (by) => {
      const tile = tileOf(id)
      if (tile) setHeight(id, tile.getBoundingClientRect().height + by)
    },
    onReset: () => setHeights(({ [id]: _, ...rest }) => rest),
  })

  // A bucket's column: the one it was added to, or else by order, odd left and even right
  // (Amanda, 2026-11-22; starting buckets, and every bucket after Reorganize)
  const columnOf = (bucket, index) => bucket.column ?? (index % 2) + 1

    // Collapse / Expand (PRD F17). Focus stays on the bucket's header afterwards.
  function toggleCollapse(id) {
    bucketActions.toggleCollapse(id)
    setTimeout(() => document.querySelector(`#bucket-${id} .bucket-header-button`)?.focus(), 0)
  }

  // Two columns that stack on their own (Amanda, 2026-11-22): odd buckets on the left, even on the
  // right, in page order, so Tab still goes 1, 2, 3. Each tile's height is measured and set as how
  // many 1px rows it spans (plus the 16px gap), so a collapsed bucket lets the ones below it in
  // its column move up. With one column it has no effect.
  useLayoutEffect(() => {
    const grid = gridRef.current
    if (!grid) return undefined
    const measure = (slot) => slot.style.setProperty('--span', Math.ceil(slot.getBoundingClientRect().height) + 16)
    const observer = new ResizeObserver((entries) => entries.forEach((entry) => measure(entry.target)))
    grid.querySelectorAll(':scope > .bucket-slot').forEach((slot) => {
      measure(slot)
      observer.observe(slot)
    })
    return () => observer.disconnect()
  })

  // Which column is shorter (Amanda, 2026-12-05): Add a Bucket, and the bucket it adds, go there.
  // Measured from the buckets' bottoms; a tie goes left. Re-measured as buckets change size.
  const [shortColumn, setShortColumn] = useState(1)
  useLayoutEffect(() => {
    const grid = gridRef.current
    if (!grid) return undefined
    const check = () => {
      const bottoms = [0, 0]
      grid.querySelectorAll(':scope > .bucket-slot:not(.add-bucket-slot):not(.is-new-bucket)').forEach((slot) => {
        const column = Number(slot.style.getPropertyValue('--col')) || 1
        bottoms[column - 1] = Math.max(bottoms[column - 1], slot.getBoundingClientRect().bottom - grid.getBoundingClientRect().top)
      })
      setShortColumn(bottoms[1] < bottoms[0] ? 2 : 1)
    }
    check()
    const observer = new ResizeObserver(check)
    grid.querySelectorAll(':scope > .bucket-slot').forEach((slot) => observer.observe(slot))
    return () => observer.disconnect()
  })

  // A newly added bucket scrolls into view, so it doesn't appear cut off below the fold
  useEffect(() => {
    if (buckets.length > bucketCount.current) {
      const tiles = gridRef.current?.querySelectorAll('.bucket-slot:not(.add-bucket-slot)')
      const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
      tiles?.[tiles.length - 1]?.scrollIntoView({ block: 'nearest', behavior: reduceMotion ? 'auto' : 'smooth' })
    }
    bucketCount.current = buckets.length
  }, [buckets.length])

  // Wait a moment so the button is visible again before focusing it
  const focusAddButton = () => setTimeout(() => addButtonRef.current?.focus(), 0)

  const emailsIn = (bucket) =>
    emails.filter((email) => email.bucketId === bucket.id && email.removedTo === null).sort(newestFirst)
  const namesExcept = (id) => buckets.filter((bucket) => bucket.id !== id).map((bucket) => bucket.name)

  // An empty bucket deletes straight away; one with emails asks where they go first (PRD F2)
  function startDelete(bucket) {
    setEditingId(null)
    if (emailsIn(bucket).length === 0) {
      bucketActions.remove(bucket, { type: 'archive' })
      focusAddButton()
    } else {
      setDeleting(bucket)
    }
  }

  if (reordering && buckets.length > 1) {
    return (
      <section className="buckets" aria-label="Buckets">
        <ReorderGrid
          buckets={buckets}
          emailsIn={emailsIn}
          bucketActions={bucketActions}
          gridProps={{
            className: `bucket-grid is-reorder ${columnSplit === null ? '' : 'is-resized'}`,
            style: columnSplit === null ? undefined : { '--column-split': columnSplit, '--column-a': `${columnSplit}fr`, '--column-b': `${1 - columnSplit}fr` },
            ref: gridRef,
          }}
        />
      </section>
    )
  }

  return (
    <section className="buckets" aria-label="Buckets">
      {/* With no buckets, a card asks for the first one and holds the Add a Bucket button
          (FirstBucketCard; Amanda, 2026-11-25), in place of the old one-line message */}
      {buckets.length === 0 &&
        (intro ? (
          intro({ onCreate: (list) => bucketActions.addMany(list) })
        ) : (
          !adding && <p className="buckets-empty">Make your first bucket to start sorting.</p>
        ))}
      <div
        className={`bucket-grid ${columnSplit === null ? '' : 'is-resized'}`}
        style={
          columnSplit === null
            ? undefined
            : { '--column-split': columnSplit, '--column-a': `${columnSplit}fr`, '--column-b': `${1 - columnSplit}fr` }
        }
        ref={gridRef}
      >
        {buckets.length > 2 && (
          <Resizer
            label="Resize the two columns of buckets"
            className="is-columns"
            onMove={splitAt}
            onNudge={(by) => splitAt(dividerX() + by)}
            onReset={() => setColumnSplit(null)}
          />
        )}
        {buckets.map((bucket, index) => (
          <BucketTile
            key={bucket.id}
            bucket={bucket}
            bucketEmails={emailsIn(bucket)}
            editing={editingId === bucket.id}
            onEdit={() => setEditingId(bucket.id)}
            onDelete={() => startDelete(bucket)}
            onReorder={buckets.length > 1 ? bucketActions.startReorder : undefined}
            onRules={onRules ? () => onRules(bucket.id) : undefined}
            onResume={() => bucketActions.resumeRules(bucket.id)}
            allEmails={emails}
            autoSort={autoSort}
            onSortBacklog={onRules ? () => onRules(bucket.id, null, null, { preview: true }) : undefined}
            onToggleCollapse={() => toggleCollapse(bucket.id)}
            column={columnOf(bucket, index)}
            onOpenBucket={onOpenBucket}
            covered={covered}
            height={heights[bucket.id]}
            resize={resizeFor(bucket.id)}
          >
            {editingId === bucket.id && (
              <BucketForm
                mode="edit"
                initial={bucket}
                otherNames={namesExcept(bucket.id)}
                onSave={(values) => {
                  bucketActions.edit(bucket.id, values)
                  setEditingId(null)
                }}
                onCancel={() => setEditingId(null)}
                onDelete={() => startDelete(bucket)}
                onRules={
                  onRules
                    ? (values) => {
                        bucketActions.edit(bucket.id, values)
                        setEditingId(null)
                        onRules(bucket.id, null, 'grid')
                      }
                    : undefined
                }
              />
            )}
          </BucketTile>
        ))}
        {adding && (
          <div className="bucket-slot is-new-bucket" style={{ '--col': shortColumn }}>
            <BucketForm
              mode="add"
              otherNames={namesExcept(null)}
              onSave={(values) => {
                bucketActions.add({ ...values, column: shortColumn })
                setAdding(false)
                focusAddButton()
              }}
              onCancel={() => {
                setAdding(false)
                focusAddButton()
              }}
              onRules={
                onRules
                  ? (values) => {
                      const id = bucketActions.add({ ...values, column: shortColumn })
                      setAdding(false)
                      onRules(id, null, 'grid')
                    }
                  : undefined
              }
            />
          </div>
        )}
        {/* Right below the shorter column's last bucket, where the next bucket will go. Hidden while
            the new-bucket form is open, so there's only one way in at a time. */}
        {!adding && !(buckets.length === 0 && intro) && (
          <div className="bucket-slot add-bucket-slot" style={{ '--col': shortColumn }}>
            <button
              ref={addButtonRef}
              type="button"
              className="add-bucket-button"
              onClick={() => {
                setEditingId(null)
                setAdding(true)
              }}
            >
              <Icon name="add" size={20} />
              Add a Bucket
            </button>
          </div>
        )}
      </div>

      {deleting && (
        <DeleteBucketDialog
          bucket={deleting}
          emailCount={emailsIn(deleting).length}
          otherBuckets={buckets.filter((bucket) => bucket.id !== deleting.id)}
          onConfirm={(destination) => {
            bucketActions.remove(deleting, destination)
            setDeleting(null)
            focusAddButton()
          }}
          onClose={() => setDeleting(null)}
        />
      )}
    </section>
  )
}
