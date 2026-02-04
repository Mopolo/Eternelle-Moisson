(function () {

    angular.module('app', ['angular-locker']);

    AppCtrl.$inject = ['$http', 'locker', '$location', '$anchorScroll', '$timeout'];
    function AppCtrl($http, locker, $location, $anchorScroll, $timeout) {
        var vm = this;

        vm.forcedZone = null;
        vm.forcedDonjon = null;
        vm.stats = {};

        vm.computeStats = function () {
            if (!vm.monsters) return;

            var total = vm.monsters.length;
            var owned = 0;

            vm.monsters.forEach(function(m) {
                if (vm.isOwned(m)) owned++;
            });

            vm.stats.total = {
                owned: owned,
                total: total,
                percent: Math.ceil(owned * 100 / total) || 0
            };

            ['monster','boss','archi'].forEach(function(type){
                var t = vm.monsters.filter(function(m){ return m.type === type; });
                var o = t.filter(function(m){ return vm.isOwned(m); });

                vm.stats[type] = {
                    owned: o.length,
                    total: t.length,
                    percent: Math.ceil(o.length * 100 / t.length) || 0
                };
            });

            vm.stats.steps = {
                percent: vm.completedStepsPercentage()
            };
        };

        function getSave() {
            var s = locker.get('save', {});
            if (Array.isArray(s)) s = {};
            return s;
        }

        vm.totalSteps = 34;
        vm.nbPersos = locker.get('nbPersos', 1);
        vm.saveNbPersos = function () {
            // Sécurité : si l'utilisateur tape 0 ou efface le champ, on remet à 1
            if (vm.nbPersos < 1 || !vm.nbPersos) {
                vm.nbPersos = 1;
            }
            locker.put('nbPersos', vm.nbPersos);
        };
        vm.nbPersosLocked = locker.get('nbPersosLocked', false);

        vm.toggleNbPersosLock = function () {
            vm.nbPersosLocked = !vm.nbPersosLocked;
            locker.put('nbPersosLocked', vm.nbPersosLocked);
        };
        vm.sorting = locker.get('sorting', 0);
        vm.saveData = getSave();
        if (Array.isArray(vm.saveData)) vm.saveData = {};
        vm.displayOwnedMonsters = locker.get('displayOwnedMonsters', true);
        vm.displayFinishedZones = locker.get('displayFinishedZones', true);
        vm.displayFinishedSteps = locker.get('displayFinishedSteps', true);
        vm.displayFinishedFamilles = locker.get('displayFinishedFamilles', true);
        vm.displayFinishedDonjons = locker.get('displayFinishedDonjons', true);

        vm.isOwned = function(monster) {
            if (!vm.saveData || !monster) return false;
            return (vm.saveData[monster.id] || 0) >= vm.nbPersos;
        };

        vm.getFullSave = function() {
            return JSON.stringify(vm.saveData); // Transforme l'objet {id: quantité} en texte
        };

        vm.toggleMonster = function(monster, val) {
            vm.saveData = getSave();
            if (!vm.saveData[monster.id]) vm.saveData[monster.id] = 0;

            if (angular.isUndefined(val)) {
                vm.saveData[monster.id] = vm.saveData[monster.id] >= vm.nbPersos ? 0 : vm.nbPersos;
            } else {
                vm.saveData[monster.id] = val ? vm.nbPersos : 0;
            }
            
            monster._count = vm.saveData[monster.id]; // Mise à jour visuelle
            locker.put('save', vm.saveData);
            vm.computeStats();
        };

        vm.getCount = function(monster) {
            vm.saveData = getSave();
            if (Array.isArray(vm.saveData)) vm.saveData = {};
            return vm.saveData[monster.id] || 0;
        };

        vm.setCount = function(monster, v) {
            vm.saveData = getSave();
            var val = parseInt(v) || 0;
            vm.saveData[monster.id] = Math.max(0, Math.min(vm.nbPersos, val));
            monster._count = vm.saveData[monster.id]; // Mise à jour visuelle
            locker.put('save', vm.saveData);
            vm.computeStats();
        };

        vm.minMonster = function(monster) {
            vm.setCount(monster, 0);
        };

        vm.maxMonster = function(monster) {
            vm.setCount(monster, vm.nbPersos);
        };

        vm.owned = function(type, zone, step, famille, donjon) {
            if (!vm.monsters) {
                return '?';
            }

            return vm.monsters.filter(function(monster) {
                if (!vm.isOwned(monster)) {
                    return false;
                }

                if (!type && !zone && !step && !famille && !donjon) {
                    return true;
                }

                if (type && monster.type == type) {
                    return true;
                }

                if (zone && monster.zones.indexOf(zone) >= 0) {
                    return true;
                }

                if (step && monster.step == step) {
                    return true;
                }

                if (famille && monster.famille == famille) {
                    return true;
                }

                if (donjon && monster.donjon && monster.donjon.indexOf(donjon) >= 0) {
                    return true;
                }

                return false;
            }).length;
        };

        vm.ownedPercentage = function(type, zone, step) {
            return Math.ceil(vm.owned(type, zone, step) * 100 / vm.total(type, zone, step)) || 0;
        };

        vm.total = function(type, zone, step, famille, donjon) {
            if (!vm.monsters) {
                return '?';
            }

            return vm.monsters.filter(function(monster) {
                if (type) {
                    return monster.type == type;
                }

                if (zone) {
                    return monster.zones.indexOf(zone) >= 0;
                }

                if (step) {
                    return monster.step == step;
                }

                if (famille) {
                    return monster.famille == famille;
                }

                if (donjon) {
                    return monster.donjon && monster.donjon.indexOf(donjon) >= 0;
                }

                return true;
            }).length;
        };

        vm.load = function() {
            if (!vm.loadData) return;

            try {
                // On essaie de lire le texte comme du JSON (nouvelle méthode)
                if (vm.loadData.indexOf('{') >= 0) {
                    vm.saveData = JSON.parse(vm.loadData);
                } else {
                    // Ancienne méthode (liste d'IDs) pour rester compatible
                    var obj = {};
                    vm.loadData.split(',').forEach(function(id) {
                        if(id.trim() !== "") obj[parseInt(id)] = vm.nbPersos;
                    });
                    vm.saveData = obj;
                }

                locker.put('save', vm.saveData);
                // Mise à jour visuelle
                angular.forEach(vm.monsters, function(monster) {
                    monster._count = vm.getCount(monster);
                });
                vm.loadData = null;
            } catch (e) {
                alert("Erreur dans le format de la sauvegarde !");
            }
            vm.computeStats();
        };

        // Génère la liste des IDs pour la sauvegarde (monstres complets)
        vm.getIds = function() {
            if (!vm.saveData) return '';
            var ids = [];
            angular.forEach(vm.saveData, function(count, id) {
                // On n'exporte que les monstres qui sont "complets" (>= nbPersos)
                if (count >= vm.nbPersos) {
                    ids.push(id);
                }
            });
            return ids.join(',');
        };

        vm.toggleZone = function(zone) {
            var newVal = true;

            if (vm.owned(false, zone) == vm.total(false, zone)) {
                newVal = false;
            }

            vm.monsters.map(function(monster) {
                if (monster.zones.indexOf(zone) >= 0) {
                    vm.toggleMonster(monster, newVal);
                }
            });
        };

        vm.toggleStep = function(step) {
            var newVal = true;

            if (vm.owned(false, false, step) == vm.total(false, false, step)) {
                newVal = false;
            }

            vm.monsters.map(function(monster) {
                if (monster.step == step) {
                    vm.toggleMonster(monster, newVal);
                }
            });
        };

        vm.toggleFamille = function(famille) {
            var newVal = true;

            if (vm.owned(false,false,false,famille) == vm.total(false,false,false,famille)) {
                newVal = false;
            }

            vm.monsters.map(function(monster) {
                if (monster.famille == famille) {
                    vm.toggleMonster(monster, newVal);
                }
            });
        };

        vm.toggleDonjon = function(donjon) {
            var newVal = true;

            if (vm.owned(false,false,false,false,donjon) == vm.total(false,false,false,false,donjon)) {
                newVal = false;
            }

            vm.monsters.map(function(monster) {
                if (monster.donjon && monster.donjon.indexOf(donjon) >= 0) {
                    vm.toggleMonster(monster, newVal);
                }
            });
        };


        vm.completedSteps = function() {
            if (!vm.monsters) {
                return '??';
            }

            return vm.monsters.map(function(monster) {
                return monster.step;
            }).sort().filter(function(step, index, steps) {
                return index == steps.indexOf(step);
            }).filter(function(step) {
                return vm.ownedPercentage(false, false, step) == 100;
            }).length;
        };

        vm.completedStepsPercentage = function() {
            return Math.ceil(vm.completedSteps() * 100 / vm.totalSteps);
        };

        vm.chooseSorting = function(sorting) {
            vm.sorting = sorting;
            locker.put('sorting', sorting);

            // On vide l'exception quand on clique manuellement sur un onglet du menu
            vm.forcedZone = null;
            vm.forcedDonjon = null;
        };


        vm.toggleOwnedMonsters = function() {
            locker.put('displayOwnedMonsters', vm.displayOwnedMonsters);
        }

        vm.toggleFinishedZones = function() {
            locker.put('displayFinishedZones', vm.displayFinishedZones);
            vm.forcedZone = null;
        }

        vm.toggleFinishedSteps = function() {
            locker.put('displayFinishedSteps', vm.displayFinishedSteps);
        }

        vm.toggleFinishedFamilles = function() {
            locker.put('displayFinishedFamilles', vm.displayFinishedFamilles);
        }

        vm.toggleFinishedDonjons = function() {
            locker.put('displayFinishedDonjons', vm.displayFinishedDonjons);
            vm.forcedZone = null;
        }

        vm.resetAll = function() {
            if (confirm('Dernière chance !')) {
                locker.clean();

                vm.sorting = 0;
                vm.saveData = null;
                vm.displayOwnedMonsters = true;
                vm.displayFinishedZones = true;
                vm.displayFinishedSteps = true;
                vm.displayFinishedFamilles = true;
                vm.displayFinishedDonjons = true;
                vm.zones = {};
                vm.steps = [];
                vm.monsters = [];

                $('#saveModal').modal('hide');
            }
        };

        vm.goToSorting = function(type, value) {
                // Définit le type de tri (1 pour Zone, 4 pour Donjon)
                vm.sorting = type;
                locker.put('sorting', type);

                // On mémorise l'élément à "forcer" (ex: "Tainéla")
                if (type === 1) vm.forcedZone = value;
                if (type === 4) vm.forcedDonjon = value;

                // On attend que le DOM se mette à jour avec le nouvel onglet avant de scroller
                $timeout(function() {
                    // L'ID HTML sera par exemple "zone-Tainéla" ou "donjon-Cours du Bouftou Royal"
                    var targetId = (type === 1 ? 'zone-' : 'donjon-') + value;
                    $location.hash(targetId);
                    $anchorScroll();
                }, 0);
        };

        $http.get('monsters.json').then(function(res) {
            vm.monsters = res.data;

            vm.zones = {};
            vm.steps = [];
            vm.familles = {};
            vm.donjons = {};

            angular.forEach(vm.monsters, function(monster) {
                // --- AJOUT : Initialise le compteur visuel ---
                monster._count = vm.getCount(monster);

                // Zones
                angular.forEach(monster.zones, function(zone) {
                    if (angular.isUndefined(vm.zones[zone])) { vm.zones[zone] = []; }
                    vm.zones[zone].push(monster);
                });

                // Steps
                if (angular.isUndefined(vm.steps[monster.step])) { vm.steps[monster.step] = []; }
                vm.steps[monster.step].push(monster);

                // Famille
                if (monster.famille) {
                    if (angular.isUndefined(vm.familles[monster.famille])) { vm.familles[monster.famille] = []; }
                    vm.familles[monster.famille].push(monster);
                }

                // Donjon
                if (monster.donjon && monster.donjon.length > 0) {
                    angular.forEach(monster.donjon, function(donjonName) {
                        if (angular.isUndefined(vm.donjons[donjonName])) { vm.donjons[donjonName] = []; }
                        vm.donjons[donjonName].push(monster);
                    });
                }
            });

            vm.computeStats();
        });

    }

    angular.module('app')
        .controller('AppCtrl', AppCtrl);

}());
