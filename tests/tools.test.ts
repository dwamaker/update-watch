import { expect, test } from 'claude-code/testing'

import { nodeLatestOnLine, wingetUpgrades } from '../hooks/tools'

test('winget rows are found by id, an installed version may hold a space', () => {
  const table = [
    'Name                                   Id                         Version     Available   Source',
    '--------------------------------------------------------------------------------------------------',
    'Git                                    Git.Git                    2.53.0.2    2.56.1      winget',
    'NVIDIA Nsight Compute 2025.3.0         Nvidia.Nsight.Compute      < 2026.3.1  2026.4.0    winget',
    'Python 3.13.0 (64-bit)                 Python.Python.3.13         3.13.0      3.13.17     winget',
    '팟플레이어-64비트                      Daum.PotPlayer             25.09.09.0  26.10.21.0  winget',
    '45 upgrades available.',
  ].join('\r\n')
  expect(wingetUpgrades(table, ['Git.Git', 'Python.Python.3.13', 'Nvidia.Nsight.Compute', 'GoLang.Go'])).toEqual([
    'Git.Git 2.53.0.2 → 2.56.1',
    'Nvidia.Nsight.Compute < 2026.3.1 → 2026.4.0',
    'Python.Python.3.13 3.13.0 → 3.13.17',
  ])
})

test('Node is compared on its own major line', () => {
  const index = [{ version: 'v26.14.0' }, { version: 'v24.23.0' }, { version: 'v24.22.3' }]
  expect(nodeLatestOnLine(index, 'v24.22.1')).toBe('v24.23.0')
  expect(nodeLatestOnLine(index, 'v22.1.0')).toBe(undefined)
})
